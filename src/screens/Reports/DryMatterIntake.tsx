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
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LineChart } from "react-native-chart-kit";
import { API } from "../../api/api";

const screenWidth = Dimensions.get("window").width;

/* -------------------- */
/* TYPES */
/* -------------------- */

interface DailyDmiRow {
  date: string;
  group1: number;
  group2: number;
  group3: number;
  group4: number;
  group5: number;
  group6: number;
  group7: number;
  group8: number;
  group9: number;
}

interface DailyAverageDmiResponse {
  from: string;
  to: string;
  data: DailyDmiRow[];
}

/* -------------------- */
/* UTIL: LOCAL DATE */
/* -------------------- */

const formatLocalDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatDisplayDate = (date: Date): string => {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  return date.toLocaleDateString("en-US", options);
};

/* -------------------- */
/* SCREEN */
/* -------------------- */

export default function DailyAverageDMIScreen() {
  const [fromDate, setFromDate] = useState<Date>(() => {
    const date = new Date();
    date.setDate(date.getDate() - 6);
    return date;
  });
  const [toDate, setToDate] = useState<Date>(new Date());
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const [tableData, setTableData] = useState<DailyDmiRow[]>([]);
  const [labels, setLabels] = useState<string[]>([]);
  const [g1, setG1] = useState<number[]>([]);
  const [g2, setG2] = useState<number[]>([]);
  const [g3, setG3] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const route = useRoute<any>();

  const { userId } = route.params;

  useEffect(() => {
    loadReport();
  }, [fromDate, toDate]);

  const safeNumber = (value: unknown): number =>
    typeof value === "number" && isFinite(value) ? value : 0;

  const formatChartDate = (dateStr: string): string => {
    if (dateStr === "7 Day Avg") return "Avg";
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `${day}-${month}`;
  };

  const formatTableDate = (dateStr: string): string => {
    if (dateStr === "7 Day Avg") return dateStr;
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const dmiCacheKey = `dmi_report_${userId}_${formatLocalDate(fromDate)}_${formatLocalDate(toDate)}`;
  const loadReport = async () => {
    // Always show cache first if available
    const cached = await getFromCache(dmiCacheKey);
    if (cached && cached.data) {
      const rows = cached.data || [];
      setTableData(Array.isArray(rows) ? rows : []);
      const chartRows = (Array.isArray(rows) ? rows : []).filter(
        (r: any) => r.date !== "7 Day Avg",
      );
      setLabels(chartRows.map((r: any) => formatChartDate(r.date)));
      setG1(chartRows.map((r: any) => safeNumber(r.group1)));
      setG2(chartRows.map((r: any) => safeNumber(r.group2)));
      setG3(chartRows.map((r: any) => safeNumber(r.group3)));
    }
    try {
      setLoading(true);
      const from = formatLocalDate(fromDate);
      const to = formatLocalDate(toDate);
      const res = await API.get<DailyAverageDmiResponse>(
        "/report/daily-average-dmi",
        { params: { from, to, userId } },
      );
      const rows = res.data.data || [];
      setTableData(rows);
      await saveToCache(dmiCacheKey, { data: rows });
      // Filter out "7 Day Avg" for chart
      const chartRows = rows.filter((r) => r.date !== "7 Day Avg");
      setLabels(chartRows.map((r) => formatChartDate(r.date)));
      setG1(chartRows.map((r) => safeNumber(r.group1)));
      setG2(chartRows.map((r) => safeNumber(r.group2)));
      setG3(chartRows.map((r) => safeNumber(r.group3)));
    } catch (err) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load DMI report",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToPDF = async () => {
    if (!tableData || tableData.length === 0) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "No data to export",
      });
      return;
    }

    // Build the HTML table for the report
    const tableHtml = `
      <table>
        <thead>
          <tr>
            <th>Date</th>
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => `<th>Group ${g}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${tableData
            .map((row) => {
              const isAvgRow = row.date === "7 Day Avg";
              return `
                <tr${isAvgRow ? ' style="background: #fef3c7; font-weight: bold;"' : ""}>
                  <td>${isAvgRow ? row.date : formatTableDate(row.date)}</td>
                  ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                    .map(
                      (g) =>
                        `<td>${Number(row[`group${g}` as keyof DailyDmiRow]).toFixed(2) || "0.00"}</td>`,
                    )
                    .join("")}
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;

    try {
      await generateEliteDairymenPDF({
        title: "Daily Average DMI of All Groups (kg)",
        content: tableHtml,
        additionalInfo: `Report Period: ${formatDisplayDate(fromDate)} - ${formatDisplayDate(toDate)}`,
      });
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to export PDF",
      });
    }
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

  return (
    <View style={styles.container}>
      {/* Date Info Bar */}
      <View style={styles.dateInfoBar}>
        <View style={styles.dateDisplay}>
          <Text style={styles.dateIcon}>📅</Text>
          <Text style={styles.dateText}>
            {formatDisplayDate(fromDate)} - {formatDisplayDate(toDate)}
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowFromPicker(true)}
        >
          <Text style={styles.buttonIcon}>📅</Text>
          <Text style={styles.buttonText}>From Date</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowToPicker(true)}
        >
          <Text style={styles.buttonIcon}>📅</Text>
          <Text style={styles.buttonText}>To Date</Text>
        </TouchableOpacity>
      </View>

      {/* Export PDF Button */}
      <View style={styles.exportContainer}>
        <TouchableOpacity
          style={[
            styles.pdfButton,
            (!tableData || tableData.length === 0) && styles.disabledButton,
          ]}
          onPress={exportToPDF}
          disabled={!tableData || tableData.length === 0}
        >
          <Text style={styles.buttonIcon}>📄</Text>
          <Text style={styles.buttonText}>Export PDF</Text>
        </TouchableOpacity>
      </View>

      {showFromPicker && (
        <DateTimePicker
          value={fromDate}
          mode="date"
          display="default"
          onChange={(_, selectedDate) => {
            setShowFromPicker(false);
            if (selectedDate) {
              setFromDate(selectedDate);
            }
          }}
        />
      )}

      {showToPicker && (
        <DateTimePicker
          value={toDate}
          mode="date"
          display="default"
          onChange={(_, selectedDate) => {
            setShowToPicker(false);
            if (selectedDate) {
              setToDate(selectedDate);
            }
          }}
        />
      )}

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading report...</Text>
          </View>
        ) : (
          <>
            {/* Chart Title */}
            <View style={styles.chartTitleContainer}>
              <Text style={styles.chartTitle}>
                📊 Daily Average DMI of Milking Groups (kg)
              </Text>
              <Text style={styles.chartSubtitle}>
                Graph for Groups 1, 2, 3 only
              </Text>
            </View>

            {/* Line Chart */}
            {labels.length > 0 && (
              <LineChart
                data={{
                  labels,
                  datasets: [
                    {
                      data: g1.length > 0 ? g1 : [0],
                      color: () => "#667eea",
                      strokeWidth: 3,
                    },
                    {
                      data: g2.length > 0 ? g2 : [0],
                      color: () => "#f97316",
                      strokeWidth: 3,
                    },
                    {
                      data: g3.length > 0 ? g3 : [0],
                      color: () => "#10b981",
                      strokeWidth: 3,
                    },
                  ],
                  legend: ["Group 1", "Group 2", "Group 3"],
                }}
                width={screenWidth - 32}
                height={280}
                yAxisSuffix=" kg"
                chartConfig={{
                  backgroundGradientFrom: "#ffffff",
                  backgroundGradientTo: "#ffffff",
                  decimalPlaces: 1,
                  color: () => "#000",
                  labelColor: () => "#555",
                  propsForDots: {
                    r: "6",
                    strokeWidth: "2",
                    stroke: "#fff",
                  },
                }}
                bezier
                style={styles.chart}
                onDataPointClick={({ value, index, dataset, getColor }) => {
                  // Find the group number by matching the dataset color to the legend order
                  let groupNum = 1;
                  if (dataset && dataset.color) {
                    const color = dataset.color(1);
                    if (color === "#667eea") groupNum = 1;
                    else if (color === "#f97316") groupNum = 2;
                    else if (color === "#10b981") groupNum = 3;
                  }

                  showToast({
                    type: "info",
                    text1: "DMI Detail",
                    text2: `Date: ${labels[index]}\nGroup ${groupNum}: ${value.toFixed(
                      2,
                    )} kg`,
                  });
                }}
              />
            )}

            {/* Data Table */}
            <View style={styles.tableTitleContainer}>
              <Text style={styles.tableTitle}>
                📋 Daily Average DMI - All Groups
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
                      styles.dateCell,
                    ]}
                  >
                    <Text style={styles.headerText}>Date</Text>
                  </View>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                    <View
                      key={g}
                      style={[
                        styles.tableCell,
                        styles.headerCell,
                        styles.groupCell,
                      ]}
                    >
                      <Text style={styles.headerText}>Group {g}</Text>
                    </View>
                  ))}
                </View>

                {/* Table Data Rows */}
                {tableData.map((row, index) => {
                  const isAvgRow = row.date === "7 Day Avg";
                  return (
                    <View
                      key={index}
                      style={[styles.tableRow, isAvgRow && styles.avgRow]}
                    >
                      <View style={[styles.tableCell, styles.dateCell]}>
                        <Text
                          style={[styles.cellText, isAvgRow && styles.avgText]}
                        >
                          {isAvgRow ? row.date : formatTableDate(row.date)}
                        </Text>
                      </View>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                        <View
                          key={g}
                          style={[styles.tableCell, styles.groupCell]}
                        >
                          <Text
                            style={[
                              styles.cellText,
                              styles.numberText,
                              isAvgRow && styles.avgText,
                            ]}
                          >
                            {Number(
                              row[`group${g}` as keyof DailyDmiRow],
                            ).toFixed(2) || "0.00"}
                          </Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            {/* Note */}
            <View style={styles.noteContainer}>
              <Text style={styles.noteText}>
                💡 Note: Tap on any point in the chart to see detailed values
              </Text>
            </View>
          </>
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
  actionBar: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 12,
    backgroundColor: "#fff",
  },
  exportContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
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
  chartTitleContainer: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 4,
  },
  chartSubtitle: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
    fontStyle: "italic",
  },
  chart: {
    borderRadius: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  tableTitleContainer: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 12,
  },
  tableTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
  },
  tableContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  tableCell: {
    padding: 12,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#e5e7eb",
  },
  dateCell: {
    width: 110,
    backgroundColor: "#f9fafb",
  },
  groupCell: {
    width: 80,
  },
  headerCell: {
    backgroundColor: "#667eea",
  },
  headerText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  cellText: {
    fontSize: 12,
    color: "#374151",
    textAlign: "center",
  },
  numberText: {
    fontWeight: "600",
    fontFamily: "monospace",
  },
  avgRow: {
    backgroundColor: "#fef3c7",
  },
  avgText: {
    fontWeight: "800",
    color: "#92400e",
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
  },
});
