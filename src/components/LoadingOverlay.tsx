import React from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Modal,
  Dimensions,
} from 'react-native';

const { width, height } = Dimensions.get('window');

interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
  subMessage?: string;
  type?: 'overlay' | 'inline' | 'fullscreen';
  showProgress?: boolean;
  progress?: number;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  visible,
  message = "Loading data...",
  subMessage,
  type = 'overlay',
  showProgress = false,
  progress = 0,
}) => {
  if (!visible) return null;

  const LoadingContent = () => (
    <View style={[
      styles.container, 
      type === 'fullscreen' && styles.fullscreen,
      type === 'inline' && styles.inline
    ]}>
      <View style={styles.loadingBox}>
        <ActivityIndicator 
          size="large" 
          color="#4A90E2" 
          style={styles.spinner}
        />
        <Text style={styles.message}>{message}</Text>
        {subMessage && (
          <Text style={styles.subMessage}>{subMessage}</Text>
        )}
        {showProgress && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill, 
                  { width: `${Math.min(progress, 100)}%` }
                ]} 
              />
            </View>
            <Text style={styles.progressText}>{Math.round(progress)}%</Text>
          </View>
        )}
      </View>
    </View>
  );

  if (type === 'overlay' || type === 'fullscreen') {
    return (
      <Modal
        transparent={true}
        animationType="fade"
        visible={visible}
        statusBarTranslucent={type === 'fullscreen'}
      >
        <LoadingContent />
      </Modal>
    );
  }

  return <LoadingContent />;
};

// Pre-defined loading messages for different scenarios
export const LoadingMessages = {
  FETCHING_DATA: {
    message: "Fetching latest data...",
    subMessage: "This may take a moment"
  },
  SYNCING_CACHE: {
    message: "Syncing with server...",
    subMessage: "Updating your local data"
  },
  LOADING_CACHED: {
    message: "Loading saved data...",
    subMessage: "Getting your offline data"
  },
  MERGING_DATA: {
    message: "Merging data...",
    subMessage: "Combining server and local data"
  },
  SAVING_OFFLINE: {
    message: "Saving for offline use...",
    subMessage: "Storing data locally"
  },
  UPDATING_CACHE: {
    message: "Updating cache...",
    subMessage: "Refreshing stored data"
  },
  CLEANING_CACHE: {
    message: "Optimizing storage...",
    subMessage: "Cleaning old data"
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  fullscreen: {
    backgroundColor: '#FFFFFF',
  },
  inline: {
    backgroundColor: 'transparent',
    padding: 20,
  },
  loadingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 30,
    alignItems: 'center',
    minWidth: width * 0.7,
    maxWidth: width * 0.9,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  spinner: {
    marginBottom: 20,
  },
  message: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333333',
    textAlign: 'center',
    marginBottom: 8,
  },
  subMessage: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 15,
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 10,
  },
  progressBar: {
    width: '100%',
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4A90E2',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: '#666666',
    fontWeight: '500',
  },
});

export default LoadingOverlay;