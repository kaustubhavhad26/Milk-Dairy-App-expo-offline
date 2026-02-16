import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { generateEliteDairymenPDF } from "@/src/utils/exportUtils";
import { showToast } from "@/src/utils/toastUtil";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRoute } from "@react-navigation/native";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { API } from "../../api/api";
import { DailyFeedEfficiencyReport } from "../../types/models";

const groupNames: Record<string, string> = {
  "1": "Group 1 (High Milk Yielders)",
  "2": "Group 2 (Medium Milk Yielders)",
  "3": "Group 3 (Low Milk Yielders)",
  "4": "Group 4 (Milk Fed Calves)",
  "5": "Group 5 (Starter)",
  "6": "Group 6 (Grower)",
  "7": "Group 7 (Heifer)",
  "8": "Group 8 (Dry, Far)",
  "9": "Group 9 (Dry, Close Up)",
};

const getLogoBase64 = async () => {
  const asset = Asset.fromModule(
    require("../../../assets/images/full-logo.jpeg"),
  );
  await asset.downloadAsync();
  const base64 = await FileSystem.readAsStringAsync(
    asset.localUri || asset.uri,
    {
      encoding: FileSystem.EncodingType.Base64,
    },
  );
  return `data:image/jpeg;base64,${base64}`;
};

export default function DailyFeedEfficiencyScreen() {
  const [date, setDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<DailyFeedEfficiencyReport | null>(null);
  const route = useRoute<any>();
  const { userId } = route.params;

  const formatLocalDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDisplayDate = (date: Date) => {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return date.toLocaleDateString("en-US", options);
  };
  const safeNum = (v: any, d = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  const normalizeReport = (raw: any): DailyFeedEfficiencyReport => {
    return {
      ...raw,
      groups: raw?.groups ?? {},
    };
  };

  const exportToPDF = async () => {
    if (!report) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "No report data to export",
      });
      return;
    }

    // Build the HTML content for the report
    const summaryTableHtml = `
      <table class="summary-table">
        <tr>
          <th>Total Herd</th>
          <th>Milking Cows</th>
          <th>Milk Yield (L)</th>
          <th>Farm Avg (L)</th>
          <th>Days In Milk</th>
        </tr>
        <tr>
          <td><strong>${report.totalHerdStrength}</strong></td>
          <td><strong>${report.totalMilkingCows}</strong></td>
          <td><strong>${report.totalMilkYield}</strong></td>
          <td><strong>${safeNum(report.farmAvgMilk, 0).toFixed(2)}</strong></td>
          <td><strong>${report.daysInMilk || "N/A"}</strong></td>
        </tr>
      </table>
    `;

    // Groups tables
    const groupHtml = Object.keys(groupNames)
      .map((groupId) => {
        const g = report.groups?.[groupId];
        if (!g) return "";
        return `
        <table style="margin-bottom: 20px;">
          <tr class="group-header"><td colspan="2">${groupNames[groupId]}</td></tr>
          ${Object.entries(g)
            .map(([key, value]) => {
              return `<tr><td><strong>${key}</strong></td><td>${value}</td></tr>`;
            })
            .join("")}
        </table>
      `;
      })
      .join("");

    const htmlContent = `
      ${summaryTableHtml}
      ${groupHtml}
    `;

    try {
      await generateEliteDairymenPDF({
        title: `Daily Feed Efficiency Report - ${formatDisplayDate(date)}`,
        content: htmlContent,
        additionalInfo: "",
      });
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to export PDF",
      });
    }
  };

  const loadReport = async (selectedDate: Date) => {
    const cacheKey = `daily_feed_efficiency_${userId}_${formatLocalDate(selectedDate)}`;

    // 1️⃣ Load cache FIRST (safe)
    const cached = await getFromCache(cacheKey);
    if (cached?.data) {
      setReport(normalizeReport(cached.data));
    }

    try {
      setLoading(true);

      const formattedDate = formatLocalDate(selectedDate);
      const response = await API.get("/report/daily-feed-efficiency", {
        params: { userId, date: formattedDate },
      });

      const normalized = normalizeReport(response.data);
      setReport(normalized);
      await saveToCache(cacheKey, { data: normalized });
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load report data",
      });

      // ❌ DO NOT wipe report if cache exists
      if (!cached?.data) {
        setReport(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      loadReport(date);
    }
  }, [date, userId]);

  const renderDataRow = (
    label: string,
    value: string | number,
    isHighlight = false,
  ) => (
    <View style={[styles.dataRow, isHighlight && styles.highlightRow]}>
      <Text style={[styles.label, isHighlight && styles.highlightLabel]}>
        {label}
      </Text>
      <Text style={[styles.value, isHighlight && styles.highlightValue]}>
        {value}
      </Text>
    </View>
  );

  const renderGroupCard = (groupId: number, data: any) => {
    if (!data) return null;

    const isMilkingGroup = groupId <= 3;
    const isCalfGroup = groupId === 4 || groupId === 5;

    // Color scheme based on group type
    const headerColor = isMilkingGroup
      ? "#667eea"
      : isCalfGroup
        ? "#f97316"
        : "#10b981";

    return (
      <View key={groupId} style={styles.groupCard}>
        <View style={[styles.groupHeader, { backgroundColor: headerColor }]}>
          <Text style={styles.groupTitle}>{groupNames[groupId]}</Text>
          <View style={styles.groupBadge}>
            <Text style={styles.groupBadgeText}>{data.animals} Animals</Text>
          </View>
        </View>

        {/* Calf Group (Group 4) */}
        {isCalfGroup && (
          <>
            {renderDataRow(
              "Avg Milk Fed [kg]",
              safeNum(data.avgMilkFed, 0).toFixed(2),
            )}
            {renderDataRow(
              "Avg Calf Starter [kg]",
              safeNum(data.avgCalfStarter, 0).toFixed(2),
            )}
            {renderDataRow(
              "Avg Grass Fed [kg]",
              safeNum(data.avgGrassFed, 0).toFixed(2),
            )}
            {renderDataRow(
              "Avg Dry Fodder [kg]",
              safeNum(data.avgDryFodder, 0).toFixed(2),
            )}
            {renderDataRow(
              "Total Cost [Rs/Day]",
              `₹${safeNum(data.tmrCostPerDay, 0).toFixed(2)}`,
              true,
            )}
            {renderDataRow(
              "Average Daily Gain [Kg]",
              safeNum(data.avgDailyGain, 0).toFixed(2),
            )}
          </>
        )}

        {/* Milking Groups (1-3) */}
        {isMilkingGroup && (
          <>
            <View style={styles.sectionDivider}>
              <Text style={styles.sectionLabel}>📦 Feed Details</Text>
            </View>
            {renderDataRow("Total TMR Fed [kg]", data.tmrFed)}
            {renderDataRow("TMR [DM%]", `${data.tmrDM}%`)}
            {renderDataRow("Leftover [kg]", data.leftover)}
            {renderDataRow("Leftover [%]", `${data.leftoverPercent}%`)}
            {renderDataRow("Avg TMR Intake [Per Cow, kg]", data.perAnimalTmr)}
            {renderDataRow("Avg DM Intake [Per Cow, kg]", data.avgDMIntake)}
            {renderDataRow("7 Day Avg DMI [kg]", data.sevenDayAvgDMI)}

            <View style={styles.sectionDivider}>
              <Text style={styles.sectionLabel}>🥛 Milk Production</Text>
            </View>
            {renderDataRow("Total Milk [Ltr]", data.totalMilk, true)}
            {renderDataRow("Group Avg [Ltr]", data.avgMilk, true)}
            {renderDataRow("7 Day Avg Milk [Ltr]", data.sevenDayAvgMilk)}
            {renderDataRow(
              "DMI/Ltr Milk [g]",
              safeNum(data.dmiPerLiterMilk, 0) * 1000,
            )}

            <View style={styles.sectionDivider}>
              <Text style={styles.sectionLabel}>💰 Cost Analysis</Text>
            </View>
            {renderDataRow("TMR Cost [Rs/kg]", `₹${data.tmrCost}`)}
            {renderDataRow(
              "Total Feeding Cost [Rs/Head]",
              `₹${(safeNum(data.tmrCostPerDay, 0) / safeNum(data.animals, 1)).toFixed(2)}`,
            )}
            {renderDataRow(
              "Feeding Cost [Rs/Ltr]",
              `₹${safeNum(data.feedCostPerLiter, 0).toFixed(2)}`,
              true,
            )}
          </>
        )}

        {/* Non-milking groups (5-9) */}
        {!isMilkingGroup && !isCalfGroup && (
          <>
            {renderDataRow("Total TMR Fed [kg]", data.tmrFed)}
            {renderDataRow("Leftover [kg]", data.leftover)}
            {renderDataRow("Leftover [%]", `${data.leftoverPercent}%`)}
            {renderDataRow(
              "Total TMR Intake [Per Animal, kg]",
              data.perAnimalTmr,
            )}
            {renderDataRow("Avg DM Intake [Per Animal, kg]", data.avgDMIntake)}
            {renderDataRow(
              "TMR Cost [Rs/Day]",
              `₹${safeNum(data.tmrCostPerDay, 0).toFixed(2)}`,
              true,
            )}
            {renderDataRow(
              "Average Daily Gain [Kg]",
              safeNum(data.avgDailyGain, 0).toFixed(2),
            )}
          </>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Date Info Bar - Compact design to work with existing header */}
      <View style={styles.dateInfoBar}>
        <View style={styles.dateDisplay}>
          <Text style={styles.dateIcon}>📅</Text>
          <Text style={styles.dateText}>{formatDisplayDate(date)}</Text>
        </View>
      </View>

      {/* Action Buttons - Modern floating style */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowPicker(true)}
        >
          <Text style={styles.buttonIcon}>📅</Text>
          <Text style={styles.buttonText}>Change Date</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.pdfButton,
            (!report || loading) && styles.disabledButton,
          ]}
          onPress={exportToPDF}
          disabled={!report || loading}
        >
          <Text style={styles.buttonIcon}>📄</Text>
          <Text style={styles.buttonText}>Export PDF</Text>
        </TouchableOpacity>
      </View>

      {showPicker && (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          onChange={(_, selectedDate) => {
            setShowPicker(false);
            if (selectedDate) {
              setDate(selectedDate);
            }
          }}
        />
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading report...</Text>
          </View>
        )}

        {!loading && !report && (
          <View style={styles.noDataContainer}>
            <Text style={styles.noDataIcon}>📊</Text>
            <Text style={styles.noDataText}>No report data available</Text>
            <Text style={styles.noDataSubtext}>
              Try selecting a different date
            </Text>
          </View>
        )}

        {report && (
          <>
            {/* Daily Report Summary Title */}
            <View style={styles.summaryTitleContainer}>
              <Text style={styles.summaryTitle}>📊 Daily Report Summary</Text>
            </View>

            {/* Summary Cards - 2 per row */}
            <View style={styles.summaryContainer}>
              <View
                style={[styles.summaryCard, { borderLeftColor: "#667eea" }]}
              >
                <View style={styles.summaryIconContainer}>
                  <Text style={styles.summaryIcon}>🐄</Text>
                </View>
                <Text style={[styles.summaryValue, { color: "#667eea" }]}>
                  {report.totalHerdStrength}
                </Text>
                <Text style={styles.summaryLabel}>Total Herd</Text>
              </View>

              <View
                style={[styles.summaryCard, { borderLeftColor: "#764ba2" }]}
              >
                <View style={styles.summaryIconContainer}>
                  <Text style={styles.summaryIcon}>🥛</Text>
                </View>
                <Text style={[styles.summaryValue, { color: "#764ba2" }]}>
                  {report.totalMilkingCows}
                </Text>
                <Text style={styles.summaryLabel}>Milking Cows</Text>
              </View>
            </View>

            <View style={styles.summaryContainer}>
              <View
                style={[styles.summaryCard, { borderLeftColor: "#f97316" }]}
              >
                <View style={styles.summaryIconContainer}>
                  <Text style={styles.summaryIcon}>🪣</Text>
                </View>
                <Text style={[styles.summaryValue, { color: "#f97316" }]}>
                  {report.totalMilkYield}
                </Text>
                <Text style={styles.summaryLabel}>Total Milk (L)</Text>
              </View>

              <View
                style={[styles.summaryCard, { borderLeftColor: "#10b981" }]}
              >
                <View style={styles.summaryIconContainer}>
                  <Text style={styles.summaryIcon}>📊</Text>
                </View>
                <Text style={[styles.summaryValue, { color: "#10b981" }]}>
                  {safeNum(report.farmAvgMilk, 0).toFixed(1)}
                </Text>
                <Text style={styles.summaryLabel}>Farm Avg (L)</Text>
              </View>
            </View>

            {/* Milking Groups */}
            <View style={styles.categoryHeader}>
              <View
                style={[styles.categoryDot, { backgroundColor: "#667eea" }]}
              />
              <Text style={styles.categoryTitle}>Milking Groups</Text>
            </View>
            {[1, 2, 3].map((id) => renderGroupCard(id, report.groups?.[id]))}

            {/* Young Stock */}
            <View style={styles.categoryHeader}>
              <View
                style={[styles.categoryDot, { backgroundColor: "#f97316" }]}
              />
              <Text style={styles.categoryTitle}>Calves & Young Stock</Text>
            </View>
            {[4, 5, 6, 7].map((id) => renderGroupCard(id, report.groups[id]))}

            {/* Heifers & Dry Cows */}
            <View style={styles.categoryHeader}>
              <View
                style={[styles.categoryDot, { backgroundColor: "#10b981" }]}
              />
              <Text style={styles.categoryTitle}>Heifers & Dry Cows</Text>
            </View>
            {[8, 9].map((id) => renderGroupCard(id, report.groups[id]))}

            {/* TMR Details Section for Milking Groups */}
            <View style={[styles.categoryHeader, { marginTop: 24 }]}>
              <View
                style={[styles.categoryDot, { backgroundColor: "#2563EB" }]}
              />
              <Text style={styles.categoryTitle}>
                TMR Details (Milking Groups)
              </Text>
            </View>
            <View
              style={{
                marginHorizontal: 16,
                marginBottom: 24,
                backgroundColor: "#fff",
                borderRadius: 14,
                overflow: "hidden",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.08,
                shadowRadius: 10,
                elevation: 4,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: "#2563EB",
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    flex: 2,
                    color: "#fff",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  Group
                </Text>
                <Text
                  style={{
                    flex: 2,
                    color: "#fff",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  TMR Fed (kg)
                </Text>
                <Text
                  style={{
                    flex: 2,
                    color: "#fff",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  TMR [DM%]
                </Text>
                <Text
                  style={{
                    flex: 2,
                    color: "#fff",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  Leftover (kg)
                </Text>
                <Text
                  style={{
                    flex: 2,
                    color: "#fff",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  Avg Intake (kg)
                </Text>
              </View>
              {[1, 2, 3].map((id, idx) => {
                const g = report.groups[id];
                if (!g) return null;
                return (
                  <View
                    key={id}
                    style={{
                      flexDirection: "row",
                      backgroundColor: idx % 2 === 0 ? "#f3f4f6" : "#fff",
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                    }}
                  >
                    <Text
                      style={{
                        flex: 2,
                        color: "#1e40af",
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      {groupNames[id]}
                    </Text>
                    <Text
                      style={{
                        flex: 2,
                        color: "#374151",
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      {g.tmrFed}
                    </Text>
                    <Text
                      style={{
                        flex: 2,
                        color: "#374151",
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      {g.tmrDM}%
                    </Text>
                    <Text
                      style={{
                        flex: 2,
                        color: "#374151",
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      {g.leftover}
                    </Text>
                    <Text
                      style={{
                        flex: 2,
                        color: "#374151",
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      {g.perAnimalTmr}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Generated: {new Date().toLocaleString()}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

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
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },
  actionBar: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    backgroundColor: "#fff",
  },
  dateButton: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#667eea",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#667eea",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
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
  buttonIcon: {
    fontSize: 18,
    marginRight: 6,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
  disabledButton: {
    backgroundColor: "#d1d5db",
    opacity: 0.6,
    shadowOpacity: 0.1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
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
  noDataContainer: {
    backgroundColor: "#fff",
    padding: 50,
    margin: 20,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  noDataIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  noDataText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 6,
  },
  noDataSubtext: {
    fontSize: 14,
    color: "#9ca3af",
    fontWeight: "500",
  },
  summaryTitleContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    letterSpacing: 0.3,
  },
  summaryContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
    borderLeftWidth: 4,
  },
  summaryIconContainer: {
    marginBottom: 6,
  },
  summaryIcon: {
    fontSize: 22,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 10,
    color: "#6b7280",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  categoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  categoryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    letterSpacing: 0.3,
  },
  groupCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  groupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
    flex: 1,
    letterSpacing: 0.3,
  },
  groupBadge: {
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  groupBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fff",
  },
  sectionDivider: {
    backgroundColor: "#f9fafb",
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  dataRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  highlightRow: {
    backgroundColor: "#eff6ff",
  },
  label: {
    fontSize: 13,
    color: "#4b5563",
    flex: 1,
    paddingRight: 10,
    fontWeight: "500",
  },
  highlightLabel: {
    fontWeight: "700",
    color: "#1e40af",
  },
  value: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    textAlign: "right",
  },
  highlightValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#667eea",
  },
  footer: {
    padding: 24,
    alignItems: "center",
    marginBottom: 10,
  },
  footerText: {
    fontSize: 11,
    color: "#9ca3af",
    fontWeight: "500",
  },
});
