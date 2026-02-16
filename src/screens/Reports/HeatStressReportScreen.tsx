
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRoute } from "@react-navigation/native";
import { useAuth } from "../../context/AuthContext";
import { API } from "../../api/api";
import { generateEliteDairymenPDF } from "../../utils/exportUtils";

interface HeatStressEntry {
  id: number;
  date: string;
  temperature: number;
  humidity: number;
  thi: number;
  status: string;
}

const THI_LEGEND = [
  { range: "58 - 67", label: "Normal" },
  { range: "68 - 75", label: "Mild stress" },
  { range: "76 - 84", label: "Moderate stress" },
  { range: "85 - 104", label: "High stress" },
];

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleString();
}

export default function HeatStressReportScreen() {
  const { user } = useAuth();
  const route = useRoute<any>();
  const userId = route.params?.userId || user?.id;
  const [date, setDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<HeatStressEntry[]>([]);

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

  const loadEntries = async (selectedDate: Date) => {
    setLoading(true);
    try {
      const formattedDate = formatLocalDate(selectedDate);
      const res = await API.get("/heat-stress", {
        params: { userId, startDate: formattedDate, endDate: formattedDate },
      });
      setEntries(res.data || []);
    } catch (e) {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      loadEntries(date);
    }
  }, [date, userId]);

  const exportToPDF = async () => {
    if (!entries.length) return;
    const tableHtml = `
      <table>
        <tr>
          <th>Date and Time Stamp</th>
          <th>Temperature (°C)</th>
          <th>Humidity (%)</th>
          <th>THI Score</th>
          <th>Status</th>
        </tr>
        ${entries
          .map(
            (item) => `
              <tr>
                <td>${formatDateTime(item.date)}</td>
                <td>${item.temperature}</td>
                <td>${item.humidity}</td>
                <td>${item.thi}</td>
                <td>${item.status}</td>
              </tr>
            `,
          )
          .join("")}
      </table>
      <table>
        <tr><th colspan="2">THI Score Interpretation</th></tr>
        ${THI_LEGEND.map(
          (l) => `<tr><td>${l.range}</td><td>${l.label}</td></tr>`
        ).join("")}
      </table>
    `;
    await generateEliteDairymenPDF({
      title: `Heat Stress Indicator Report - ${formatDisplayDate(date)}`,
      content: tableHtml,
      additionalInfo: "",
    });
  };

  return (
    <View style={styles.container}>
      {/* Date Info Bar */}
      <View style={styles.dateInfoBar}>
        <View style={styles.dateDisplay}>
          <Text style={styles.dateIcon}>📅</Text>
          <Text style={styles.dateText}>{formatDisplayDate(date)}</Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowPicker(true)}
        >
          <Text style={styles.buttonIcon}>📅</Text>
          <Text style={styles.buttonText}>Change Date</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pdfButton, (!entries.length || loading) && styles.disabledButton]}
          onPress={exportToPDF}
          disabled={!entries.length || loading}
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
            if (selectedDate) setDate(selectedDate);
          }}
        />
      )}

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading report...</Text>
          </View>
        )}

        {!loading && !entries.length && (
          <View style={styles.noDataContainer}>
            <Text style={styles.noDataIcon}>📊</Text>
            <Text style={styles.noDataText}>No report data available</Text>
            <Text style={styles.noDataSubtext}>Try selecting a different date</Text>
          </View>
        )}

        {entries.length > 0 && (
          <>
            <View style={styles.summaryTitleContainer}>
              <Text style={styles.summaryTitle}>🌡️ Heat Stress Indicator Summary</Text>
            </View>
            <View style={styles.summaryContainer}>
              <View style={[styles.summaryCard, { borderLeftColor: "#2563EB" }]}> 
                <Text style={styles.summaryLabel}>Temperature (°C)</Text>
                <Text style={styles.summaryValue}>{entries[0].temperature}</Text>
              </View>
              <View style={[styles.summaryCard, { borderLeftColor: "#f59e0b" }]}> 
                <Text style={styles.summaryLabel}>Humidity (%)</Text>
                <Text style={styles.summaryValue}>{entries[0].humidity}</Text>
              </View>
              <View style={[styles.summaryCard, { borderLeftColor: "#dc2626" }]}> 
                <Text style={styles.summaryLabel}>THI Score</Text>
                <Text style={styles.summaryValue}>{entries[0].thi}</Text>
              </View>
              <View style={[styles.summaryCard, { borderLeftColor: "#7f1d1d" }]}> 
                <Text style={styles.summaryLabel}>Status</Text>
                <Text style={styles.summaryValue}>{entries[0].status}</Text>
              </View>
            </View>

            {/* Table */}
            <View style={styles.tableHeader}>
              <Text style={[styles.cell, styles.headerCell]}>Date and Time Stamp</Text>
              <Text style={[styles.cell, styles.headerCell]}>Temperature (°C)</Text>
              <Text style={[styles.cell, styles.headerCell]}>Humidity (%)</Text>
              <Text style={[styles.cell, styles.headerCell]}>THI Score</Text>
              <Text style={[styles.cell, styles.headerCell]}>Status</Text>
            </View>
            {entries.map((item) => (
              <View key={item.id} style={styles.row}>
                <Text style={styles.cell}>{formatDateTime(item.date)}</Text>
                <Text style={styles.cell}>{item.temperature}</Text>
                <Text style={styles.cell}>{item.humidity}</Text>
                <Text style={styles.cell}>{item.thi}</Text>
                <Text style={styles.cell}>{item.status}</Text>
              </View>
            ))}

            {/* Legend */}
            <View style={styles.legendSection}>
              <Text style={styles.legendTitle}>THI Score Interpretation</Text>
              {THI_LEGEND.map((l) => (
                <View key={l.range} style={styles.legendRow}>
                  <Text style={styles.legendCell}>{l.range}</Text>
                  <Text style={styles.legendCell}>{l.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>Generated: {new Date().toLocaleString()}</Text>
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
  },
  dateIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  dateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e0e7ff",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 10,
  },
  pdfButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonIcon: {
    fontSize: 16,
    marginRight: 6,
    color: "#374151",
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  scrollView: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    alignItems: "center",
    marginTop: 40,
  },
  loadingText: {
    fontSize: 15,
    color: "#667eea",
    marginTop: 10,
  },
  noDataContainer: {
    alignItems: "center",
    marginTop: 40,
  },
  noDataIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  noDataText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#dc2626",
    marginBottom: 4,
  },
  noDataSubtext: {
    fontSize: 12,
    color: "#6b7280",
  },
  summaryTitleContainer: {
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2563EB",
    textAlign: "center",
  },
  summaryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  summaryCard: {
    flex: 1,
    minWidth: 120,
    marginBottom: 6,
    marginRight: 10,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderLeftWidth: 6,
    padding: 12,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#fde047",
    borderRadius: 6,
    marginBottom: 4,
    paddingVertical: 6,
  },
  row: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 6,
    marginBottom: 2,
    paddingVertical: 6,
  },
  cell: {
    flex: 1,
    textAlign: "center",
    fontSize: 13,
    color: "#222",
  },
  headerCell: {
    fontWeight: "700",
    color: "#1f2937",
    fontSize: 13,
  },
  legendSection: {
    marginTop: 30,
    backgroundColor: "#fef9c3",
    borderRadius: 8,
    padding: 10,
  },
  legendTitle: {
    fontWeight: "700",
    fontSize: 15,
    color: "#a16207",
    marginBottom: 8,
    textAlign: "center",
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  legendCell: {
    flex: 1,
    fontSize: 13,
    color: "#7c4700",
    textAlign: "center",
  },
  footer: {
    marginTop: 30,
    alignItems: "center",
  },
  footerText: {
    fontSize: 12,
    color: "#6b7280",
    fontStyle: "italic",
  },
});
