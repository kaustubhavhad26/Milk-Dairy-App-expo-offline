import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
  FlatList,
} from 'react-native';
import { useEnhancedData } from '../../hooks/useEnhancedData';
import LoadingOverlay, { LoadingMessages } from '../../components/LoadingOverlay';
import { getCacheStats } from '../../utils/enhancedCacheManager';

interface Animal {
  id: number;
  animalNumber: string;
  name?: string;
  groupId: number;
  userId: number;
  createdAt: string;
  _isPending?: boolean;
  _cacheTimestamp?: number;
}

interface ExampleScreenProps {
  route: {
    params: {
      userId: number;
      groupId: number;
    };
  };
}

/**
 * Example screen demonstrating enhanced caching with 30-day rolling window,
 * duplicate prevention, and nice loading messages
 */
const ExampleEnhancedCacheScreen: React.FC<ExampleScreenProps> = ({ route }) => {
  const { userId, groupId } = route.params;
  const [cacheStats, setCacheStats] = useState<any>(null);

  // Use enhanced data hook with 30-day cache
  const {
    data: animals,
    loading,
    loadingState,
    error,
    source,
    isStale,
    lastUpdated,
    refetch,
    refresh,
    addOptimistic,
    updateCache,
  } = useEnhancedData<Animal[]>(
    `/animals/${groupId}/${userId}`,
    {
      cacheKey: `animals_${groupId}_${userId}`,
      keyField: 'animalNumber', // Use animalNumber for duplicate detection
      autoFetch: true,
      refreshOnMount: false,
      enableMerging: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      onSuccess: (data, source) => {
        console.log(`✅ Animals loaded from ${source}: ${data.length} records`);
      },
      onError: (err) => {
        console.error('❌ Animals load error:', err);
      },
      onLoadingStateChange: (state) => {
        console.log(`🔄 Loading state: ${state}`);
      }
    }
  );

  // Load cache statistics
  const loadCacheStats = useCallback(async () => {
    try {
      const stats = await getCacheStats();
      setCacheStats(stats);
    } catch (error) {
      console.error('Error loading cache stats:', error);
    }
  }, []);

  // Simulate adding a new animal optimistically
  const handleAddAnimal = useCallback(async () => {
    const newAnimal: Animal = {
      id: Date.now(), // Temporary ID
      animalNumber: `A${Date.now()}`,
      name: `New Animal ${Date.now()}`,
      groupId,
      userId,
      createdAt: new Date().toISOString(),
      _isPending: true,
    };

    try {
      // Add optimistically to cache and UI
      await addOptimistic(newAnimal);
      
      Alert.alert(
        'Animal Added', 
        'Animal added optimistically. It will sync when online.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to add animal');
    }
  }, [addOptimistic, groupId, userId]);

  // Force refresh from server
  const handleForceRefresh = useCallback(async () => {
    try {
      await refresh();
      Alert.alert('Success', 'Data refreshed from server');
    } catch (error) {
      Alert.alert('Error', 'Failed to refresh data');
    }
  }, [refresh]);

  // Render animal item
  const renderAnimalItem = ({ item }: { item: Animal }) => (
    <View style={[
      styles.animalItem,
      item._isPending && styles.pendingItem
    ]}>
      <Text style={styles.animalNumber}>{item.animalNumber}</Text>
      <Text style={styles.animalName}>{item.name || 'No name'}</Text>
      {item._isPending && (
        <Text style={styles.pendingText}>Syncing...</Text>
      )}
      <Text style={styles.timestamp}>
        {new Date(item.createdAt).toLocaleDateString()}
      </Text>
    </View>
  );

  // Get loading message based on state
  const getLoadingMessage = () => {
    switch (loadingState) {
      case 'loading-cached':
        return LoadingMessages.LOADING_CACHED;
      case 'loading-server':
        return LoadingMessages.FETCHING_DATA;
      case 'syncing':
        return LoadingMessages.SYNCING_CACHE;
      case 'merging':
        return LoadingMessages.MERGING_DATA;
      case 'saving':
        return LoadingMessages.SAVING_OFFLINE;
      default:
        return LoadingMessages.FETCHING_DATA;
    }
  };

  return (
    <View style={styles.container}>
      {/* Loading Overlay with nice messages */}
      <LoadingOverlay
        visible={loading && loadingState !== 'idle'}
        {...getLoadingMessage()}
        type="overlay"
      />

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading && loadingState === 'syncing'}
            onRefresh={refetch}
            colors={['#4A90E2']}
          />
        }
      >
        {/* Status Information */}
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Data Status</Text>
          
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Source:</Text>
            <Text style={[
              styles.statusValue,
              source === 'cache' && styles.cacheSource,
              source === 'server' && styles.serverSource,
              source === 'merged' && styles.mergedSource,
            ]}>
              {source?.toUpperCase() || 'LOADING'}
            </Text>
          </View>

          {lastUpdated && (
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Updated:</Text>
              <Text style={styles.statusValue}>
                {lastUpdated.toLocaleString()}
              </Text>
            </View>
          )}

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Records:</Text>
            <Text style={styles.statusValue}>
              {animals?.length || 0}
            </Text>
          </View>

          {isStale && (
            <Text style={styles.staleWarning}>
              ⚠️ Data may be outdated
            </Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleForceRefresh}
            disabled={loading}
          >
            <Text style={styles.actionButtonText}>Force Refresh</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={handleAddAnimal}
            disabled={loading}
          >
            <Text style={styles.actionButtonText}>Add Animal (Optimistic)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.tertiaryButton]}
            onPress={loadCacheStats}
          >
            <Text style={styles.actionButtonText}>Show Cache Stats</Text>
          </TouchableOpacity>
        </View>

        {/* Cache Statistics */}
        {cacheStats && (
          <View style={styles.statusCard}>
            <Text style={styles.statusTitle}>Cache Statistics</Text>
            <Text style={styles.statusText}>
              Total Entries: {cacheStats.totalEntries}
            </Text>
            <Text style={styles.statusText}>
              Total Size: {cacheStats.totalSize}
            </Text>
            {cacheStats.oldestEntry && (
              <Text style={styles.statusText}>
                Oldest: {cacheStats.oldestEntry.toLocaleString()}
              </Text>
            )}
            {cacheStats.newestEntry && (
              <Text style={styles.statusText}>
                Newest: {cacheStats.newestEntry.toLocaleString()}
              </Text>
            )}
          </View>
        )}

        {/* Error Display */}
        {error && (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Error</Text>
            <Text style={styles.errorText}>
              {error.message || 'An error occurred'}
            </Text>
          </View>
        )}

        {/* Data List */}
        <View style={styles.dataCard}>
          <Text style={styles.dataTitle}>
            Animals {animals && `(${animals.length})`}
          </Text>
          
          {animals && animals.length > 0 ? (
            <FlatList
              data={animals}
              keyExtractor={(item) => `${item.animalNumber}_${item.id}`}
              renderItem={renderAnimalItem}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <Text style={styles.emptyText}>
              {loading ? 'Loading animals...' : 'No animals found'}
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333333',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusLabel: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '500',
  },
  statusValue: {
    fontSize: 14,
    color: '#333333',
    fontWeight: '600',
  },
  statusText: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 4,
  },
  cacheSource: {
    color: '#FF9500',
  },
  serverSource: {
    color: '#4A90E2',
  },
  mergedSource: {
    color: '#50C878',
  },
  staleWarning: {
    fontSize: 14,
    color: '#FF6B6B',
    fontWeight: '500',
    marginTop: 8,
  },
  actionContainer: {
    marginBottom: 16,
  },
  actionButton: {
    backgroundColor: '#4A90E2',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  secondaryButton: {
    backgroundColor: '#50C878',
  },
  tertiaryButton: {
    backgroundColor: '#FF9500',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  dataCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dataTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333333',
  },
  animalItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  pendingItem: {
    backgroundColor: '#FFF9E6',
    borderRadius: 8,
    marginVertical: 2,
    paddingHorizontal: 8,
  },
  animalNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333333',
  },
  animalName: {
    fontSize: 14,
    color: '#666666',
    marginTop: 2,
  },
  timestamp: {
    fontSize: 12,
    color: '#999999',
    marginTop: 4,
  },
  pendingText: {
    fontSize: 12,
    color: '#FF9500',
    fontStyle: 'italic',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
    padding: 20,
  },
  errorCard: {
    backgroundColor: '#FFE5E5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderColor: '#FF6B6B',
    borderWidth: 1,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF6B6B',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#CC0000',
  },
});

export default ExampleEnhancedCacheScreen;