import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { generateEliteDairymenPDF } from "@/src/utils/exportUtils";
import { showToast } from "@/src/utils/toastUtil";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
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
const screenWidth = Dimensions.get("window").width;
/* -------------------- */
/* TYPES */
/* -------------------- */

interface CowMilkRow {
  date: string;
  milk: number;
}

interface CowWiseMilkReport {
  cowNo: string;
  from: string;
  to: string;
  rows: CowMilkRow[];
  avg7Day: number;
}

/* -------------------- */
/* UTIL */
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

const formatTableDate = (dateStr: string): string => {
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

/* -------------------- */
/* SCREEN */
/* -------------------- */

export default function CowWiseMilkReportScreen() {
  const route = useRoute<any>();
  const { userId } = route.params;

  const [fromDate, setFromDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d;
  });
  const [toDate, setToDate] = useState<Date>(new Date());

  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const [cowNo, setCowNo] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<CowWiseMilkReport | null>(null);
  const [cowList, setCowList] = useState<string[]>([]);

  const cowListCacheKey = `cowwise_cowlist_${userId}`;
  const loadCowNumbers = async () => {
    // Always show cache first if available
    const cached = await getFromCache(cowListCacheKey);
    if (cached && Array.isArray(cached.data)) {
      setCowList(cached.data);
      if (cached.data.length > 0) {
        setCowNo(cached.data[0]);
      }
    }
    // Fetch from API in background
    try {
      const res = await API.get("/report/cow-numbers", {
        params: { userId },
      });
      const cows = res.data.cows || [];
      setCowList(cows);
      await saveToCache(cowListCacheKey, { data: cows });
      if (cows.length > 0) {
        setCowNo(cows[0]);
      } else {
        showToast({
          type: "error",
          text1: "No Animals Found",
          text2:
            "No animals found in milking groups (Groups 1, 2, 3). Please add animals to these groups first.",
        });
      }
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load animal numbers. Please check your connection.",
      });
    }
  };

  useEffect(() => {
    loadCowNumbers();
  }, []);

  useEffect(() => {
    if (cowNo) {
      loadReport();
    }
  }, [fromDate, toDate, cowNo]);

  const reportCacheKey = `cowwise_report_${userId}_${cowNo}_${formatLocalDate(fromDate)}_${formatLocalDate(toDate)}`;
  const loadReport = async () => {
    if (!cowNo) return;

    // Always show cache first if available
    const cached = await getFromCache(reportCacheKey);
    if (
      cached &&
      cached.data &&
      typeof cached.data === "object" &&
      "cowNo" in cached.data &&
      "from" in cached.data &&
      "to" in cached.data &&
      "rows" in cached.data &&
      "avg7Day" in cached.data
    ) {
      setReport(cached.data as CowWiseMilkReport);
    }

    try {
      setLoading(true);
      const res = await API.get<CowWiseMilkReport>("/report/cow-wise-milk", {
        params: {
          userId,
          cowNo,
          from: formatLocalDate(fromDate),
          to: formatLocalDate(toDate),
        },
      });
      setReport(res.data);
      await saveToCache(reportCacheKey, { data: res.data });
    } catch (error) {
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
    if (!report || report.rows.length === 0) {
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
            <th>Milk Yield (Ltr)</th>
          </tr>
        </thead>
        <tbody>
          ${report.rows
            .map(
              (row) => `
          <tr>
            <td>${formatTableDate(row.date)}</td>
            <td>${row.milk.toFixed(1)}</td>
          </tr>
        `,
            )
            .join("")}
        <tr>
          <td><b>7 Day Avg</b></td>
          <td><b>${report.avg7Day.toFixed(1)}</b></td>
        </tr>
      </tbody>
    </table>
  `;

    try {
      await generateEliteDairymenPDF({
        title: "Cow Wise Milk Yield Report",
        content: tableHtml,
        additionalInfo: `Animal Number: ${report.cowNo} | Period: ${formatDisplayDate(fromDate)} - ${formatDisplayDate(toDate)}`,
      });
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to export PDF",
      });
    }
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

      {/* Cow Selection */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Select Animal Number</Text>
        <View style={styles.pickerContainer}>
          {cowList.length === 0 ? (
            <View style={styles.emptyPickerContainer}>
              <Text style={styles.emptyPickerText}>
                No animals found in milking groups (1, 2, 3)
              </Text>
            </View>
          ) : (
            <Picker
              selectedValue={cowNo}
              onValueChange={(v) => setCowNo(v)}
              style={styles.picker}
            >
              {cowList.map((c) => (
                <Picker.Item key={c} label={`Animal Number: ${c}`} value={c} />
              ))}
            </Picker>
          )}
        </View>
      </View>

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
        ) : report ? (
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

            {(() => {
              // Build last 7 days date array
              const today = new Date(toDate);
              const last7Days: Date[] = [];
              for (let i = 6; i >= 0; i--) {
                const d = new Date(today);
                d.setDate(today.getDate() - i);
                last7Days.push(d);
              }
              // Map date string to milk value
              const milkMap = new Map(
                report.rows.map((r) => [
                  formatLocalDate(new Date(r.date)),
                  r.milk,
                ]),
              );
              // Build chart data: milk value for each of last 7 days, 0 if not present
              const chartData = last7Days.map(
                (d) => milkMap.get(formatLocalDate(d)) ?? 0,
              );
              // X-axis labels: dd-mm
              const labels = last7Days.map(
                (d) =>
                  `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}`,
              );
              // Y-axis: start from 0, step 10
              const maxMilk = Math.max(20, ...chartData);
              const yAxisInterval = 10;
              const yAxisMax =
                Math.ceil(maxMilk / yAxisInterval) * yAxisInterval;
              // For toast: also show actual milk value if present
              return (
                <LineChart
                  data={{
                    labels,
                    datasets: [
                      {
                        data: chartData,
                        color: () => "#667eea",
                        strokeWidth: 3,
                      },
                    ],
                    legend: [`Animal ${report.cowNo}`],
                  }}
                  width={screenWidth - 32}
                  height={280}
                  yAxisSuffix=" L"
                  yLabelsOffset={8}
                  fromZero={true}
                  segments={yAxisMax / yAxisInterval}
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
                  onDataPointClick={({ value, index }) => {
                    // Find the date for this point
                    const d = last7Days[index];
                    const dateStr = formatLocalDate(d);
                    const actualMilk = milkMap.get(dateStr);
                    let milkInfo = `Date: ${labels[index]}\nAnimal ${report.cowNo}: ${value.toFixed(1)} L`;
                    if (actualMilk !== undefined) {
                      milkInfo += `\nMilk Added: ${actualMilk.toFixed(1)} L`;
                    } else {
                      milkInfo += `\nNo milk added on this day.`;
                    }
                    showToast({
                      type: "info",
                      text1: "Milk Average",
                      text2: milkInfo,
                    });
                  }}
                />
              );
            })()}

            {/* Table Section */}
            <View style={styles.tableContainer}>
              <Text style={styles.tableTitle}>
                📋 Milk Yield - Animal {report.cowNo}
              </Text>

              {/* Table Header */}
              <View style={styles.tableRow}>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Date</Text>
                </View>
                <View style={[styles.tableCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Milk Yield (Ltr)</Text>
                </View>
              </View>

              {/* Table Data */}
              {report.rows.map((row, index) => (
                <View key={index} style={styles.tableRow}>
                  <View style={styles.tableCell}>
                    <Text style={styles.cellText}>
                      {formatTableDate(row.date)}
                    </Text>
                  </View>
                  <View style={styles.tableCell}>
                    <Text style={[styles.cellText, styles.numberText]}>
                      {row.milk.toFixed(1)}
                    </Text>
                  </View>
                </View>
              ))}

              {/* Average Row */}
              <View style={[styles.tableRow, styles.avgRow]}>
                <View style={styles.tableCell}>
                  <Text style={styles.avgText}>7 Day Avg</Text>
                </View>
                <View style={styles.tableCell}>
                  <Text style={[styles.avgText, styles.numberText]}>
                    {report.avg7Day.toFixed(1)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Note */}
            <View style={styles.noteContainer}>
              <Text style={styles.noteText}>
                💡 Note: Display value of that point upon touching the graph at
                particular point. Region marked for reference.
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              Select an animal number to view the report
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
  actionBar: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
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
  sectionContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: "#fff",
  },
  chartTitleContainer: {
    paddingHorizontal: 16,
    paddingTop: 24,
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
  emptyPickerContainer: {
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  emptyPickerText: {
    fontSize: 14,
    color: "#ef4444",
    fontWeight: "600",
    textAlign: "center",
  },
  exportContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: "#fff",
  },
  excelButton: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#059669",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#059669",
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
  tableContainer: {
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
    padding: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  headerCell: {
    backgroundColor: "#667eea",
  },
  headerText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  cellText: {
    fontSize: 13,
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
    fontSize: 13,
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
  },
});
