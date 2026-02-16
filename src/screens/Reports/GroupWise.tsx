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

interface Row {
  date: string;
  group1: number;
  group2: number;
  group3: number;
}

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

export default function GroupWiseDailyMilkAvgScreen() {
  const { userId } = useRoute<any>().params;

  const [fromDate, setFromDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d;
  });
  const [toDate, setToDate] = useState<Date>(new Date());
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadReport();
  }, [fromDate, toDate]);

  const groupWiseCacheKey = `groupwise_report_${userId}_${formatLocalDate(fromDate)}_${formatLocalDate(toDate)}`;
  const loadReport = async () => {
    // Always show cache first if available
    const cached = await getFromCache(groupWiseCacheKey);
    if (cached && Array.isArray(cached.data)) {
      setRows(cached.data);
    }
    try {
      setLoading(true);
      const res = await API.get("/report/group-wise-daily-milk-avg", {
        params: {
          userId,
          from: formatLocalDate(fromDate),
          to: formatLocalDate(toDate),
        },
      });
      setRows(res.data.data || []);
      await saveToCache(groupWiseCacheKey, { data: res.data.data || [] });
    } catch (e) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load report",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToPDF = async () => {
    if (!rows || rows.length === 0) {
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
            <th>Group 1</th>
            <th>Group 2</th>
            <th>Group 3</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map((row) => {
              const isAvgRow = row.date === "7 Day Avg";
              return `
              <tr${isAvgRow ? ' style="background: #fef3c7; font-weight: bold;"' : ""}>
                <td>${isAvgRow ? row.date : formatTableDate(row.date)}</td>
                <td>${row.group1.toFixed(1)}</td>
                <td>${row.group2.toFixed(1)}</td>
                <td>${row.group3.toFixed(1)}</td>
              </tr>
            `;
            })
            .join("")}
        </tbody>
      </table>
    `;

    try {
      await generateEliteDairymenPDF({
        title: "Daily Milk Avg (Ltr, Group Wise)",
        content: tableHtml,
        additionalInfo: `Period: ${formatDisplayDate(fromDate)} - ${formatDisplayDate(toDate)}`,
      });
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to export PDF",
      });
    }
  };

  const chartRows = rows.filter((r) => r.date !== "7 Day Avg");
  const labels = chartRows.map((r) => formatChartDate(r.date));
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
            (!rows || rows.length === 0) && styles.disabledButton,
          ]}
          onPress={exportToPDF}
          disabled={!rows || rows.length === 0}
        >
          <Text style={styles.buttonIcon}>📄</Text>
          <Text style={styles.buttonText}>Export PDF</Text>
        </TouchableOpacity>
      </View>

      {/* Date Pickers */}
      {showFromPicker && (
        <DateTimePicker
          value={fromDate}
          mode="date"
          onChange={(_, d) => {
            setShowFromPicker(false);
            if (d) setFromDate(d);
          }}
        />
      )}

      {showToPicker && (
        <DateTimePicker
          value={toDate}
          mode="date"
          onChange={(_, d) => {
            setShowToPicker(false);
            if (d) setToDate(d);
          }}
        />
      )}

      {/* Report Content */}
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
            {/* Chart Section */}
            <View style={styles.chartTitleContainer}>
              <Text style={styles.chartTitle}>
                📊 Daily Milk Avg (Ltr, Group Wise)
              </Text>
              <Text style={styles.chartSubtitle}>
                Graph for Milking Groups only
              </Text>
            </View>

            {labels.length > 0 && (
              <LineChart
                data={{
                  labels,
                  datasets: [
                    {
                      data: chartRows.map((r) => r.group1),
                      color: () => "#667eea",
                      strokeWidth: 3,
                    },
                    {
                      data: chartRows.map((r) => r.group2),
                      color: () => "#f97316",
                      strokeWidth: 3,
                    },
                    {
                      data: chartRows.map((r) => r.group3),
                      color: () => "#10b981",
                      strokeWidth: 3,
                    },
                  ],
                  legend: ["Group 1", "Group 2", "Group 3"],
                }}
                width={screenWidth - 32}
                height={280}
                yAxisSuffix=" L"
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
                  // Find the group number by matching the dataset color
                  const datasets = [
                    { color: "#667eea" },
                    { color: "#f97316" },
                    { color: "#10b981" },
                  ];
                  let groupNum = 1;
                  if (dataset && typeof dataset.color === "function") {
                    const color = dataset.color(1);
                    const foundIdx = datasets.findIndex(
                      (d) => d.color === color,
                    );
                    groupNum = foundIdx >= 0 ? foundIdx + 1 : 1;
                  }
                  showToast({
                    type: "info",
                    text1: "Milk Average",
                    text2: `Date: ${labels[index]}\nGroup ${groupNum}: ${value.toFixed(
                      1,
                    )} L`,
                  });
                }}
              />
            )}

            {/* Table Section */}
            <View style={styles.tableContainer}>
              <Text style={styles.tableTitle}>
                📋 Daily Milk Avg - All Milking Groups
              </Text>

              {/* Table Header */}
              <View style={styles.tableRow}>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Date</Text>
                </View>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Group 1</Text>
                </View>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Group 2</Text>
                </View>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Group 3</Text>
                </View>
              </View>

              {/* Table Data */}
              {rows.map((row, index) => {
                const isAvgRow = row.date === "7 Day Avg";
                return (
                  <View
                    key={index}
                    style={[styles.tableRow, isAvgRow && styles.avgRow]}
                  >
                    <View style={styles.tableCell}>
                      <Text
                        style={[styles.cellText, isAvgRow && styles.avgText]}
                      >
                        {isAvgRow ? row.date : formatTableDate(row.date)}
                      </Text>
                    </View>
                    <View style={styles.tableCell}>
                      <Text
                        style={[
                          styles.cellText,
                          styles.numberText,
                          isAvgRow && styles.avgText,
                        ]}
                      >
                        {row.group1.toFixed(1)}
                      </Text>
                    </View>
                    <View style={styles.tableCell}>
                      <Text
                        style={[
                          styles.cellText,
                          styles.numberText,
                          isAvgRow && styles.avgText,
                        ]}
                      >
                        {row.group2.toFixed(1)}
                      </Text>
                    </View>
                    <View style={styles.tableCell}>
                      <Text
                        style={[
                          styles.cellText,
                          styles.numberText,
                          isAvgRow && styles.avgText,
                        ]}
                      >
                        {row.group3.toFixed(1)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Note */}
            <View style={styles.noteContainer}>
              <Text style={styles.noteText}>
                💡 Note: Display value of that point upon touching the graph at
                particular point. Region marked for reference.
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
  tableContainer: {
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 16,
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
  },
  tableTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  tableCell: {
    flex: 1,
    padding: 12,
    justifyContent: "center",
    alignItems: "center",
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
    lineHeight: 18,
  },
});
