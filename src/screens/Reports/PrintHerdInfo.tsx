import { Picker } from "@react-native-picker/picker";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { generateEliteDairymenPDF } from "@/src/utils/exportUtils";
import { showToast } from "@/src/utils/toastUtil";
import { useRoute } from "@react-navigation/native";
import { API } from "../../api/api";

const screenWidth = Dimensions.get("window").width;

/* -------------------- */
/* TYPES */
/* -------------------- */

interface AnimalDetails {
  breed?: string;
  ageMonths?: string;
  bodyWeightKg?: string;
  lactationNo?: string;
  dateOfCalving?: string;
  milkYield7DayAvg?: string;
  pedigree?: {
    damNo?: string;
    bullName?: string;
    damPrevYieldKg?: string;
  };
  health?: {
    bcs?: string;
    dungScore?: string;
    lameness?: string;
    teatScore?: string;
    vaccination?: string[] | string;
    otherConditions?: string;
  };
  [key: string]: any;
}

interface Animal {
  id: number;
  animalNumber: string;
  userId: number;
  groupId: number;
  details: AnimalDetails | null;
  createdAt: string;
  updatedAt: string;
}

interface MilkRecord {
  date: string;
  milkLit: number;
  shift: string;
}

interface AnimalWithMilk extends Animal {
  milkRecords?: MilkRecord[];
  avgMilk7Days?: number;
  totalMilk7Days?: number;
  lastMilkingDate?: string | null;
}

interface GroupedAnimals {
  [groupId: number]: AnimalWithMilk[];
}

/* -------------------- */
/* UTIL */
/* -------------------- */

const formatDisplayDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  return date.toLocaleDateString("en-US", options);
};

const formatShortDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
};

const formatLocalDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getGroupName = (groupId: number): string => {
  const groupNames: { [key: number]: string } = {
    1: "Group 1 - High Yielders",
    2: "Group 2 - Medium Yielders",
    3: "Group 3 - Low Yielders",
    4: "Group 4 - Starter Calf (0-2 Months)",
    5: "Group 5 - Starter Calf (3-6 Months)",
    6: "Group 6 - Grower Calf (6-12 Months)",
    7: "Group 7 - Heifer (12-18 Months)",
    8: "Group 8 - Dry Cow Far off (−60 to −21 days)",
    9: "Group 9 - Dry Cow Close up (−21 to 0 days)",
    10: "Group 10 - Deleted Animals",
  };
  return groupNames[groupId] || `Group ${groupId}`;
};

const getGroupColor = (groupId: number): string => {
  if (groupId <= 3) return "#667eea"; // Milking groups - Purple
  if (groupId <= 7) return "#f97316"; // Calves - Orange
  if (groupId <= 9) return "#10b981"; // Heifers & Dry - Green
  return "#7c7f84"; // Deleted Animals - Gray
};

/* -------------------- */
/* SCREEN */
/* -------------------- */

export default function HerdInfoReportScreen() {
  const route = useRoute<any>();
  const { userId } = route.params;

  const [animals, setAnimals] = useState<AnimalWithMilk[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<number>(0); // 0 = All groups
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAnimalsWithMilkData();
  }, []);

  const loadAnimalsWithMilkData = async () => {
    try {
      setLoading(true);

      const animalsCacheKey = `animals_${userId}`;

      // Fetch from cache
      const cached = await getFromCache(animalsCacheKey);
      const cachedAnimals: AnimalWithMilk[] = Array.isArray(cached?.data)
        ? cached.data
        : [];
      if (cachedAnimals.length > 0) {
        setAnimals(cachedAnimals);
      }

      // Fetch from API and update cache
      const res = await API.get(`/animals?userId=${userId}`);
      const userAnimals = res.data || [];
      await saveToCache(animalsCacheKey, { data: userAnimals });
      setAnimals(userAnimals);
    } catch (error) {
      console.error("Failed to load animals:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        "Error details:",
        (error as any)?.response?.data || errorMessage,
      );
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load herd information",
      });
    } finally {
      setLoading(false);
    }
  };

  const groupAnimals = (): GroupedAnimals => {
    const grouped: GroupedAnimals = {};

    const filteredAnimals =
      selectedGroup === 0
        ? animals
        : animals.filter((a) => a.groupId === selectedGroup);

    filteredAnimals.forEach((animal) => {
      if (!grouped[animal.groupId]) {
        grouped[animal.groupId] = [];
      }
      grouped[animal.groupId].push(animal);
    });

    return grouped;
  };

  const calculateStatistics = () => {
    const filteredAnimals =
      selectedGroup === 0
        ? animals
        : animals.filter((a) => a.groupId === selectedGroup);

    const totalAnimals = filteredAnimals.length;
    const groupCounts = filteredAnimals.reduce(
      (acc, animal) => {
        acc[animal.groupId] = (acc[animal.groupId] || 0) + 1;
        return acc;
      },
      {} as { [key: number]: number },
    );

    const milkingCows =
      (groupCounts[1] || 0) + (groupCounts[2] || 0) + (groupCounts[3] || 0);
    const calves = (groupCounts[4] || 0) + (groupCounts[5] || 0);
    const heifers =
      (groupCounts[6] || 0) + (groupCounts[7] || 0) + (groupCounts[8] || 0);
    const dryCows = groupCounts[9] || 0;

    // Calculate total milk production (last 7 days)
    const totalMilkProduction = filteredAnimals
      .filter((a) => a.groupId >= 1 && a.groupId <= 3)
      .reduce((sum, a) => sum + (a.totalMilk7Days || 0), 0);

    return {
      totalAnimals,
      milkingCows,
      calves,
      heifers,
      dryCows,
      groupCounts,
      totalMilkProduction: parseFloat(totalMilkProduction.toFixed(2)),
    };
  };

  const exportToPDF = async () => {
    if (!animals || animals.length === 0) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "No data to export",
      });
      return;
    }

    const stats = calculateStatistics();
    const grouped = groupAnimals();

    try {
      const statsContent = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 30px;">
          <div class="summary-box">
            <h3>Total Animals</h3>
            <div class="value">${stats.totalAnimals}</div>
          </div>
          <div class="summary-box">
            <h3>Milking Cows</h3>
            <div class="value">${stats.milkingCows}</div>
          </div>
          <div class="summary-box">
            <h3>Total Milk Production</h3>
            <div class="value">${stats.totalMilkProduction}L</div>
          </div>
        </div>
      `;

      const groupTables = Object.entries(grouped)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([groupId, groupAnimals]) => {
          const gId = Number(groupId);
          const isMilkingGroup = gId >= 1 && gId <= 3;

          return `
            <div style="margin-bottom: 30px;">
              <h3 style="color: #2563EB; font-size: 18px; font-weight: 600; margin-bottom: 15px;">
                ${getGroupName(gId)}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Animal #</th>
                    <th>Breed</th>
                    <th>Age</th>
                    <th>Weight (kg)</th>
                    <th>Lactation</th>
                    <th>Days in Milk</th>
                    ${isMilkingGroup ? "<th>Avg Milk (7d)</th>" : ""}
                    ${isMilkingGroup ? "<th>Total Milk (7d)</th>" : ""}
                    ${isMilkingGroup ? "<th>Last Milking</th>" : ""}
                    <th>Health Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${groupAnimals
                    .map((animal: AnimalWithMilk) => {
                      const details = animal.details || {};
                      const healthStatus = details.healthStatus || "Healthy";
                      const healthColor =
                        healthStatus === "Healthy"
                          ? "#059669"
                          : healthStatus === "Treatment"
                            ? "#f59e0b"
                            : "#dc2626";

                      return `
                        <tr>
                          <td style="font-weight: 600;">${animal.animalNumber}</td>
                          <td>${details.breed || "-"}</td>
                          <td>${details.age || "-"}</td>
                          <td>${details.weight || "-"}</td>
                          <td>${details.lactationNumber || "-"}</td>
                          <td>${details.daysInMilk || "-"}</td>
                          ${isMilkingGroup ? `<td style="font-weight: 600; color: #2563EB;">${animal.avgMilk7Days ? animal.avgMilk7Days + " L" : "-"}</td>` : ""}
                          ${isMilkingGroup ? `<td style="font-weight: 600; color: #2563EB;">${animal.totalMilk7Days ? animal.totalMilk7Days + " L" : "-"}</td>` : ""}
                          ${isMilkingGroup ? `<td>${animal.lastMilkingDate ? formatShortDate(animal.lastMilkingDate) : "-"}</td>` : ""}
                          <td style="color: ${healthColor}; font-weight: 600;">${healthStatus}</td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          `;
        })
        .join("");

      const content = statsContent + groupTables;

      await generateEliteDairymenPDF({
        title: "🐄 Comprehensive Herd Information Report",
        content,
        additionalInfo: `📊 Data Period: Last 7 Days | Filter: ${selectedGroup === 0 ? "All Groups" : getGroupName(selectedGroup)}`,
      });

      showToast({
        type: "success",
        text1: "Success",
        text2: "Herd Info Report exported successfully",
      });
    } catch (error) {
      console.error("PDF export error:", error);
      showToast({
        type: "error",
        text1: "Export Failed",
        text2: "Failed to export PDF. Please try again.",
      });
    }
  };

  const stats = calculateStatistics();
  const grouped = groupAnimals();

  return (
    <View style={styles.container}>
      {/* Header Info */}
      <View style={styles.dateInfoBar}>
        <View style={styles.dateDisplay}>
          <Text style={styles.dateIcon}>🐄</Text>
          <Text style={styles.dateText}>Herd Information Report</Text>
        </View>
        <Text style={styles.subText}>with Last 7 Days Milking Details</Text>
      </View>

      {/* Group Filter */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Filter by Group</Text>
        <View style={styles.pickerContainer}>
          <Picker
            selectedValue={selectedGroup}
            onValueChange={(v) => setSelectedGroup(Number(v))}
            style={styles.picker}
          >
            <Picker.Item label="All Groups" value={0} />
            <Picker.Item label="Group 1 - High Yielders" value={1} />
            <Picker.Item label="Group 2 - Medium Yielders" value={2} />
            <Picker.Item label="Group 3 - Low Yielders" value={3} />
            <Picker.Item label="Group 4 - Starter Calf (0-2 Months)" value={4} />
            <Picker.Item label="Group 5 - Starter Calf (3-6 Months)" value={5} />
            <Picker.Item label="Group 6 - Grower Calf (6-12 Months)" value={6} />
            <Picker.Item label="Group 7 - Heifer (12-18 Months)" value={7} />
            <Picker.Item label="Group 8 - Dry Cow Far off (−60 to −21 days)" value={8} />
            <Picker.Item label="Group 9 - Dry Cow Close up (−21 to 0 days)" value={9} />
              <Picker.Item label="Group 10 - Deleted Animals" value={10} />
          </Picker>
        </View>
      </View>

      {/* Export Buttons */}
      <View style={styles.exportContainer}>
        <TouchableOpacity
          style={[
            styles.pdfButton,
            (!animals || animals.length === 0 || loading) &&
              styles.disabledButton,
          ]}
          onPress={exportToPDF}
          disabled={!animals || animals.length === 0 || loading}
        >
          <Text style={styles.buttonIcon}>📄</Text>
          <Text style={styles.buttonText}>Export to PDF</Text>
        </TouchableOpacity>
      </View>

      {/* Report Content */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading herd information...</Text>
          </View>
        ) : animals.length > 0 ? (
          <>
            {/* Statistics Cards */}
            <View style={styles.statsContainer}>
              <View style={[styles.statCard, { borderLeftColor: "#667eea" }]}>
                <Text style={styles.statValue}>{stats.totalAnimals}</Text>
                <Text style={styles.statLabel}>Total Animals</Text>
              </View>

              <View style={[styles.statCard, { borderLeftColor: "#667eea" }]}>
                <Text style={styles.statValue}>{stats.milkingCows}</Text>
                <Text style={styles.statLabel}>Milking Cows</Text>
              </View>

              <View style={[styles.statCard, { borderLeftColor: "#f97316" }]}>
                <Text style={styles.statValue}>{stats.calves}</Text>
                <Text style={styles.statLabel}>Calves</Text>
              </View>

              <View style={[styles.statCard, { borderLeftColor: "#10b981" }]}>
                <Text style={styles.statValue}>
                  {stats.heifers + stats.dryCows}
                </Text>
                <Text style={styles.statLabel}>Heifers & Dry</Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { borderLeftColor: "#8b5cf6", width: "100%" },
                ]}
              >
                <Text style={styles.statValue}>
                  {stats.totalMilkProduction}L
                </Text>
                <Text style={styles.statLabel}>Total Milk (Last 7 Days)</Text>
              </View>
            </View>

            {/* Group-wise Animal List */}
            {Object.entries(grouped)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([groupId, groupAnimals]) => {
                const gId = Number(groupId);
                const groupColor = getGroupColor(gId);
                const isMilkingGroup = gId >= 1 && gId <= 3;

                return (
                  <View key={groupId} style={styles.groupSection}>
                    <View
                      style={[
                        styles.groupHeader,
                        { backgroundColor: groupColor },
                      ]}
                    >
                      <Text style={styles.groupHeaderText}>
                        {getGroupName(gId)}
                      </Text>
                      <Text style={styles.groupHeaderCount}>
                        {groupAnimals.length} animals
                      </Text>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={true}
                      style={styles.tableContainer}
                    >
                      <View>
                        {/* Table Header */}
                        <View style={styles.tableRow}>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 100 },
                            ]}
                          >
                            <Text style={styles.headerText}>Animal No.</Text>
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 120 },
                            ]}
                          >
                            <Text style={styles.headerText}>Breed</Text>
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 80 },
                            ]}
                          >
                            <Text style={styles.headerText}>Age</Text>
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 90 },
                            ]}
                          >
                            <Text style={styles.headerText}>Weight</Text>
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 90 },
                            ]}
                          >
                            <Text style={styles.headerText}>Lactation</Text>
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 100 },
                            ]}
                          >
                            <Text style={styles.headerText}>Days in Milk</Text>
                          </View>
                          {isMilkingGroup && (
                            <>
                              <View
                                style={[
                                  styles.tableCell,
                                  styles.headerCell,
                                  styles.milkHeaderCell,
                                  { width: 110 },
                                ]}
                              >
                                <Text style={styles.headerText}>
                                  Avg Milk (7d)
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.tableCell,
                                  styles.headerCell,
                                  styles.milkHeaderCell,
                                  { width: 110 },
                                ]}
                              >
                                <Text style={styles.headerText}>
                                  Total Milk (7d)
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.tableCell,
                                  styles.headerCell,
                                  styles.milkHeaderCell,
                                  { width: 120 },
                                ]}
                              >
                                <Text style={styles.headerText}>
                                  Last Milking
                                </Text>
                              </View>
                            </>
                          )}
                          <View
                            style={[
                              styles.tableCell,
                              styles.headerCell,
                              { width: 120 },
                            ]}
                          >
                            <Text style={styles.headerText}>Health Status</Text>
                          </View>
                        </View>

                        {/* Table Data */}
                        {groupAnimals.map(
                          (animal: AnimalWithMilk, index: number) => {
                            const details = animal.details || {};

                            // Debug logging to see actual data structure
                            if (index === 0) {
                              console.log("Sample animal data:", animal);
                              console.log("Sample animal details:", details);
                            }

                            // Calculate days in milk if calving date exists
                            let daysInMilk = "-";
                            if (details.dateOfCalving) {
                              const calvingDate = new Date(
                                details.dateOfCalving,
                              );
                              const today = new Date();
                              const timeDiff =
                                today.getTime() - calvingDate.getTime();
                              const daysDiff = Math.floor(
                                timeDiff / (1000 * 3600 * 24),
                              );
                              daysInMilk =
                                daysDiff > 0 ? daysDiff.toString() : "-";
                            }

                            return (
                              <View key={index} style={styles.tableRow}>
                                <View
                                  style={[styles.tableCell, { width: 100 }]}
                                >
                                  <Text
                                    style={[
                                      styles.cellText,
                                      styles.animalNumber,
                                    ]}
                                  >
                                    {animal.animalNumber}
                                  </Text>
                                </View>
                                <View
                                  style={[styles.tableCell, { width: 120 }]}
                                >
                                  <Text style={styles.cellText}>
                                    {details.breed || "-"}
                                  </Text>
                                </View>
                                <View style={[styles.tableCell, { width: 80 }]}>
                                  <Text style={styles.cellText}>
                                    {details.ageMonths
                                      ? `${details.ageMonths}m`
                                      : "-"}
                                  </Text>
                                </View>
                                <View style={[styles.tableCell, { width: 90 }]}>
                                  <Text style={styles.cellText}>
                                    {details.bodyWeightKg
                                      ? `${details.bodyWeightKg} kg`
                                      : "-"}
                                  </Text>
                                </View>
                                <View style={[styles.tableCell, { width: 90 }]}>
                                  <Text style={styles.cellText}>
                                    {details.lactationNo || "-"}
                                  </Text>
                                </View>
                                <View
                                  style={[styles.tableCell, { width: 100 }]}
                                >
                                  <Text style={styles.cellText}>
                                    {daysInMilk}
                                  </Text>
                                </View>
                                {isMilkingGroup && (
                                  <>
                                    <View
                                      style={[
                                        styles.tableCell,
                                        styles.milkCell,
                                        { width: 110 },
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.cellText,
                                          styles.milkText,
                                        ]}
                                      >
                                        {animal.avgMilk7Days
                                          ? `${animal.avgMilk7Days} L`
                                          : "-"}
                                      </Text>
                                    </View>
                                    <View
                                      style={[
                                        styles.tableCell,
                                        styles.milkCell,
                                        { width: 110 },
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.cellText,
                                          styles.milkText,
                                        ]}
                                      >
                                        {animal.totalMilk7Days
                                          ? `${animal.totalMilk7Days} L`
                                          : "-"}
                                      </Text>
                                    </View>
                                    <View
                                      style={[
                                        styles.tableCell,
                                        styles.milkCell,
                                        { width: 120 },
                                      ]}
                                    >
                                      <Text style={styles.cellText}>
                                        {animal.lastMilkingDate
                                          ? formatShortDate(
                                              animal.lastMilkingDate,
                                            )
                                          : "-"}
                                      </Text>
                                    </View>
                                  </>
                                )}
                                <View
                                  style={[styles.tableCell, { width: 120 }]}
                                >
                                  <Text
                                    style={[
                                      styles.cellText,
                                      {
                                        color: details.health?.otherConditions
                                          ? "#ef4444"
                                          : "#10b981",
                                        fontWeight: "600",
                                      },
                                    ]}
                                  >
                                    {details.health?.otherConditions
                                      ? details.health.otherConditions
                                      : details.health?.bcs ||
                                          details.health?.dungScore ||
                                          details.health?.lameness
                                        ? `BCS:${details.health.bcs || "-"} DS:${details.health.dungScore || "-"}`
                                        : "Healthy"}
                                  </Text>
                                </View>
                              </View>
                            );
                          },
                        )}
                      </View>
                    </ScrollView>
                  </View>
                );
              })}

            {/* Note */}
            <View style={styles.noteContainer}>
              <Text style={styles.noteText}>
                💡 Note: Herd information includes all animals organized by
                groups. Milking data (Groups 1-3) shows average and total milk
                production from the last 7 days. Use the filter to view specific
                groups. Yellow highlighted cells show milking performance.
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              No animals found in the herd. Please add animals first.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/* -------------------- */
/* STYLES */
/* -------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  dateInfoBar: {
    backgroundColor: "#fff",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  dateDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  dateIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  dateText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  subText: {
    fontSize: 11,
    color: "#6b7280",
    textAlign: "center",
    marginTop: 4,
    fontStyle: "italic",
  },
  sectionContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: "#fff",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 8,
  },
  pickerContainer: {
    backgroundColor: "#f9fafb",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  picker: {
    height: 50,
  },
  exportContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: "#fff",
  },
  pdfButton: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#10b981",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10b981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  disabledButton: {
    backgroundColor: "#d1d5db",
    opacity: 0.6,
    shadowOpacity: 0.1,
  },
  buttonIcon: {
    fontSize: 18,
    marginRight: 6,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    padding: 60,
    alignItems: "center",
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: "#6b7280",
    fontWeight: "600",
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1f2937",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: "#6b7280",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  groupSection: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
  },
  groupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  groupHeaderText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  groupHeaderCount: {
    fontSize: 13,
    fontWeight: "600",
    color: "#fff",
    opacity: 0.9,
  },
  tableContainer: {
    backgroundColor: "#fff",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  tableCell: {
    padding: 12,
    justifyContent: "center",
    borderRightWidth: 1,
    borderRightColor: "#e5e7eb",
  },
  headerCell: {
    backgroundColor: "#f3f4f6",
  },
  milkHeaderCell: {
    backgroundColor: "#fef3c7",
  },
  milkCell: {
    backgroundColor: "#fffbeb",
  },
  headerText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#374151",
    textAlign: "center",
  },
  cellText: {
    fontSize: 12,
    color: "#374151",
    textAlign: "center",
  },
  milkText: {
    fontWeight: "700",
    color: "#f59e0b",
  },
  animalNumber: {
    fontWeight: "700",
    color: "#667eea",
  },
  noteContainer: {
    marginHorizontal: 16,
    marginVertical: 20,
    padding: 12,
    backgroundColor: "#eff6ff",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#667eea",
  },
  noteText: {
    fontSize: 12,
    color: "#1e40af",
    fontStyle: "italic",
    lineHeight: 18,
  },
  emptyContainer: {
    padding: 60,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    color: "#9ca3af",
    fontStyle: "italic",
    textAlign: "center",
  },
});
