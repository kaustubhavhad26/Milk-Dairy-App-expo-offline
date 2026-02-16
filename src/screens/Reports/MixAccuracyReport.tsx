// import DateTimePicker from "@react-native-community/datetimepicker";
// import { useRoute } from "@react-navigation/native";
// import React, { useEffect, useState } from "react";
// import {
//   Dimensions,
//   Modal,
//   ScrollView,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { PieChart } from "react-native-gifted-charts";
// import { generateEliteDairymenPDF } from "../../utils/exportUtils";
// import { API } from "../../api/api";
// const screenWidth = Dimensions.get("window").width;

// const groupNames: Record<string, string> = {
//   "1": "Group 1 (High Milk Yielders)",
//   "2": "Group 2 (Medium Milk Yielders)",
//   "3": "Group 3 (Low Milk Yielders)",
//   "4": "Group 4 (Milk Fed Calves)",
//   "5": "Group 5 (Starter)",
//   "6": "Group 6 (Grower)",
//   "7": "Group 7 (Heifer)",
//   "8": "Group 8 (Dry, Far)",
//   "9": "Group 9 (Dry, Close Up)",
// };

// function getAccuracyColor(accuracy: number) {
//   if (accuracy >= 95) return "#22c55e"; // green
//   if (accuracy >= 90) return "#fde047"; // yellow
//   if (accuracy >= 85) return "#fb923c"; // orange
//   return "#ef4444"; // red
// }

// const formatDisplayDate = (dateStr: string) => {
//   const date = new Date(dateStr);
//   return date.toLocaleDateString("en-US", {
//     year: "numeric",
//     month: "long",
//     day: "numeric",
//   });
// };

// type IngredientRow = {
//   ingredient: string;
//   planned: number;
//   actual: number;
//   deviation: number;
//   accuracy: number;
//   weightage: number;
// };

// type Group = {
//   groupId: number;
//   overallAccuracy: number;
//   createdAt?: string;
//   ingredients?: IngredientRow[];
// };

// export default function MixAccuracyReport() {
//   const { userId } = useRoute<any>().params;

//   const [date, setDate] = useState(new Date());
//   const [showDatePicker, setShowDatePicker] = useState(false);
//   const [loading, setLoading] = useState(false);
//   const [groups, setGroups] = useState<Group[]>([]);
//   const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);

//   useEffect(() => {
//     fetchReport();
//   }, [date]);

//   // Always send date as local YYYY-MM-DD (not UTC)
//   const getLocalDateString = (d: Date) => {
//     const year = d.getFullYear();
//     const month = String(d.getMonth() + 1).padStart(2, "0");
//     const day = String(d.getDate()).padStart(2, "0");
//     return `${year}-${month}-${day}`;
//   };

//   const fetchReport = async () => {
//     setLoading(true);
//     setSelectedGroup(null);
//     try {
//       const dateStr = getLocalDateString(date);
//       const res = await API.get(
//         `/report/mix-accuracy?userId=${userId}&date=${dateStr}`,
//       );
//       setGroups(res.data.groups || []);
//     } catch (e) {
//       setGroups([]);
//     }
//     setLoading(false);
//   };
// const exportToPDF = async () => {
//   if (!selectedGroup || !selectedGroup.ingredients || selectedGroup.ingredients.length === 0) {
//     // You can use your showToast or Alert here if needed
//     return;
//   }

//   const tableHtml = `
//     <table>
//       <thead>
//         <tr>
//           <th>Ingredient</th>
//           <th>Planned (kg)</th>
//           <th>Actual (kg)</th>
//           <th>Deviation (kg)</th>
//           <th>Accuracy (%)</th>
//           <th>Weightage (%)</th>
//         </tr>
//       </thead>
//       <tbody>
//         ${selectedGroup.ingredients
//           .map(
//             (row) => `
//           <tr>
//             <td>${row.ingredient}</td>
//             <td>${row.planned}</td>
//             <td>${row.actual}</td>
//             <td>${row.deviation}</td>
//             <td>${row.accuracy.toFixed(1)}</td>
//             <td>${row.weightage}</td>
//           </tr>
//         `
//           )
//           .join("")}
//       </tbody>
//     </table>
//   `;

//   try {
//     await generateEliteDairymenPDF({
//       title: "Mix Accuracy Report",
//       content: tableHtml,
//       additionalInfo: `Group: ${selectedGroup.groupId} | Date: ${selectedGroup.createdAt || formatDisplayDate(date.toISOString())}`,
//     });
//   } catch (error) {
//     // You can use your showToast or Alert here if needed
//   }
// };
//   const handleDateChange = (event: any, selectedDate?: Date) => {
//     setShowDatePicker(false);
//     if (selectedDate) setDate(selectedDate);
//   };

//   return (
//     <View style={styles.container}>
//       {/* Date Picker */}
//       <View style={styles.dateInfoBar}>
//         <TouchableOpacity
//           style={styles.dateDisplay}
//           onPress={() => setShowDatePicker(true)}
//         >
//           <Text style={styles.dateIcon}>📅</Text>
//           <Text style={styles.dateText}>
//             {formatDisplayDate(date.toISOString())}
//           </Text>
//         </TouchableOpacity>
//         <TouchableOpacity
//   style={{
//     backgroundColor: "#10b981",
//     padding: 12,
//     borderRadius: 8,
//     alignItems: "center",
//     marginVertical: 10,
//     opacity: !selectedGroup?.ingredients?.length ? 0.5 : 1,
//   }}
//   onPress={exportToPDF}
//   disabled={!selectedGroup?.ingredients?.length}
// >
//   <Text style={{ color: "#fff", fontWeight: "bold" }}>Export PDF</Text>
// </TouchableOpacity>
//         {showDatePicker && (
//           <DateTimePicker
//             value={date}
//             mode="date"
//             display="default"
//             onChange={handleDateChange}
//             maximumDate={new Date()}
//           />
//         )}
//       </View>

//       {/* Group List */}
//       <ScrollView style={styles.scrollView}>
//         <View style={styles.tableContainer}>
//           <View style={[styles.tableRow, styles.headerCell]}>
//             <Text style={[styles.tableCell, styles.headerText, { flex: 0.5 }]}>
//               Sl No
//             </Text>
//             <Text style={[styles.tableCell, styles.headerText, { flex: 2 }]}>
//               Groups
//             </Text>
//             <Text style={[styles.tableCell, styles.headerText, { flex: 2 }]}>
//               Accuracy
//             </Text>
//             <Text
//               style={[styles.tableCell, styles.headerText, { flex: 0.7 }]}
//             ></Text>
//           </View>
//           {groups.map((g, idx) => (
//             <View key={g.groupId} style={styles.tableRow}>
//               <Text style={[styles.tableCell, { flex: 0.5 }]}>{idx + 1}</Text>
//               <Text style={[styles.tableCell, { flex: 2 }]}>
//                 {groupNames[g.groupId] || `Group ${g.groupId}`}
//               </Text>
//               <View style={[styles.tableCell, { flex: 2 }]}>
//                 <PieChart
//                   data={[
//                     {
//                       value: g.overallAccuracy,
//                       color: getAccuracyColor(g.overallAccuracy),
//                     },
//                     { value: 100 - g.overallAccuracy, color: "#e5e7eb" },
//                   ]}
//                   radius={28}
//                   innerRadius={22}
//                   showText
//                   centerLabelComponent={() => (
//                     <Text
//                       style={{
//                         color: "#222",
//                         fontSize: 14,
//                         fontWeight: "bold",
//                       }}
//                     >
//                       {g.overallAccuracy ? g.overallAccuracy.toFixed(1) : 0}%
//                     </Text>
//                   )}
//                 />
//               </View>
//               <TouchableOpacity
//                 style={[styles.tableCell, { flex: 0.7 }]}
//                 onPress={() => setSelectedGroup(g)}
//                 disabled={!g.ingredients || g.ingredients.length === 0}
//               >
//                 <Text
//                   style={{
//                     fontSize: 22,
//                     color: "#6366f1",
//                     opacity: g.ingredients?.length ? 1 : 0.3,
//                   }}
//                 >
//                   {">"}
//                 </Text>
//               </TouchableOpacity>
//             </View>
//           ))}
//         </View>
//       </ScrollView>

//       {/* Group Details Modal */}
//       <Modal visible={!!selectedGroup} animationType="slide" transparent>
//         <View style={styles.modalOverlay}>
//           <View style={styles.modalContent}>
//             <TouchableOpacity
//               style={styles.closeBtn}
//               onPress={() => setSelectedGroup(null)}
//             >
//               <Text style={{ fontSize: 20, color: "#ef4444" }}>✕</Text>
//             </TouchableOpacity>
//             {selectedGroup && (
//               <>
//                 <Text style={styles.modalTitle}>
//                   {groupNames[String(selectedGroup.groupId)]}
//                 </Text>
//                 <Text style={styles.modalSubtitle}>
//                   Date:{" "}
//                   {selectedGroup.createdAt
//                     ? formatDisplayDate(selectedGroup.createdAt)
//                     : formatDisplayDate(date.toISOString())}
//                 </Text>
//                 <View style={styles.modalPieChart}>
//                   <PieChart
//                     data={[
//                       {
//                         value: selectedGroup.overallAccuracy,
//                         color: getAccuracyColor(selectedGroup.overallAccuracy),
//                       },
//                       {
//                         value: 100 - selectedGroup.overallAccuracy,
//                         color: "#e5e7eb",
//                       },
//                     ]}
//                     radius={38}
//                     innerRadius={30}
//                     showText
//                     centerLabelComponent={() => (
//                       <Text
//                         style={{
//                           color: "#222",
//                           fontSize: 18,
//                           fontWeight: "bold",
//                         }}
//                       >
//                         {selectedGroup.overallAccuracy
//                           ? selectedGroup.overallAccuracy.toFixed(1)
//                           : 0}
//                         %
//                       </Text>
//                     )}
//                   />
//                 </View>
//                 {/* Ingredient Table */}
//                 <ScrollView horizontal>
//                   <View>
//                     <View style={[styles.tableRow, styles.headerCell]}>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 90 },
//                         ]}
//                       >
//                         Ingredient
//                       </Text>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 70 },
//                         ]}
//                       >
//                         Planned (kg)
//                       </Text>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 70 },
//                         ]}
//                       >
//                         Actual (kg)
//                       </Text>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 70 },
//                         ]}
//                       >
//                         Deviation (kg)
//                       </Text>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 70 },
//                         ]}
//                       >
//                         Accuracy (%)
//                       </Text>
//                       <Text
//                         style={[
//                           styles.tableCell,
//                           styles.headerText,
//                           { minWidth: 70 },
//                         ]}
//                       >
//                         Weightage (%)
//                       </Text>
//                     </View>
//                     {selectedGroup.ingredients?.map((row, i) => (
//                       <View key={i} style={styles.tableRow}>
//                         <Text style={[styles.tableCell, { minWidth: 90 }]}>
//                           {row.ingredient}
//                         </Text>
//                         <Text style={[styles.tableCell, { minWidth: 70 }]}>
//                           {row.planned}
//                         </Text>
//                         <Text style={[styles.tableCell, { minWidth: 70 }]}>
//                           {row.actual}
//                         </Text>
//                         <Text style={[styles.tableCell, { minWidth: 70 }]}>
//                           {row.deviation}
//                         </Text>
//                         <Text
//                           style={[
//                             styles.tableCell,
//                             {
//                               minWidth: 70,
//                               color: getAccuracyColor(row.accuracy),
//                             },
//                           ]}
//                         >
//                           {row.accuracy.toFixed(1)}
//                         </Text>
//                         <Text style={[styles.tableCell, { minWidth: 70 }]}>
//                           {row.weightage}
//                         </Text>
//                       </View>
//                     ))}
//                   </View>
//                 </ScrollView>
//               </>
//             )}
//           </View>
//         </View>
//       </Modal>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: { flex: 1, backgroundColor: "#f8fafc" },
//   dateInfoBar: {
//     backgroundColor: "#fff",
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//     borderBottomWidth: 1,
//     borderBottomColor: "#e5e7eb",
//     elevation: 2,
//   },
//   dateDisplay: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   dateIcon: { fontSize: 18, marginRight: 8 },
//   dateText: { fontSize: 13, fontWeight: "600", color: "#374151" },
//   scrollView: { flex: 1 },
//   tableContainer: {
//     margin: 16,
//     backgroundColor: "#fff",
//     borderRadius: 12,
//     elevation: 4,
//     overflow: "hidden",
//   },
//   tableRow: {
//     flexDirection: "row",
//     borderBottomWidth: 1,
//     borderBottomColor: "#e5e7eb",
//   },
//   tableCell: {
//     padding: 12,
//     justifyContent: "center",
//     alignItems: "center",
//     borderRightWidth: 1,
//     borderRightColor: "#e5e7eb",
//   },
//   headerCell: { backgroundColor: "#667eea" },
//   headerText: {
//     fontSize: 11,
//     fontWeight: "700",
//     color: "#fff",
//     textAlign: "center",
//   },
//   modalOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0,0,0,0.2)",
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   modalContent: {
//     width: screenWidth - 32,
//     backgroundColor: "#fff",
//     borderRadius: 16,
//     padding: 18,
//     elevation: 8,
//   },
//   closeBtn: { position: "absolute", top: 10, right: 10, zIndex: 2 },
//   modalTitle: {
//     fontSize: 18,
//     fontWeight: "800",
//     color: "#1f2937",
//     textAlign: "center",
//     marginBottom: 4,
//   },
//   modalSubtitle: {
//     fontSize: 12,
//     color: "#6b7280",
//     textAlign: "center",
//     fontStyle: "italic",
//     marginBottom: 10,
//   },
//   modalPieChart: { alignItems: "center", marginVertical: 10 },
// });
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRoute } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { PieChart } from "react-native-gifted-charts";
import { API } from "../../api/api";
import { generateEliteDairymenPDF } from "../../utils/exportUtils";
const screenWidth = Dimensions.get("window").width;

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

function getAccuracyColor(accuracy: number) {
  if (accuracy >= 95) return "#22c55e"; // green
  if (accuracy >= 90) return "#fde047"; // yellow
  if (accuracy >= 85) return "#fb923c"; // orange
  return "#ef4444"; // red
}

const formatDisplayDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

type IngredientRow = {
  ingredient: string;
  planned: number;
  actual: number;
  deviation: number;
  accuracy: number;
  weightage: number;
};

type Group = {
  groupId: number;
  overallAccuracy: number;
  createdAt?: string;
  ingredients?: IngredientRow[];
};

export default function MixAccuracyReport() {
  const { userId } = useRoute<any>().params;

  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);

  useEffect(() => {
    fetchReport();
  }, [date]);

  // Always send date as local YYYY-MM-DD (not UTC)
  const getLocalDateString = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const fetchReport = async () => {
    setLoading(true);
    setSelectedGroup(null);
    try {
      const dateStr = getLocalDateString(date);
      const res = await API.get(
        `/report/mix-accuracy?userId=${userId}&date=${dateStr}`,
      );
      setGroups(res.data.groups || []);
    } catch (e) {
      setGroups([]);
    }
    setLoading(false);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) setDate(selectedDate);
  };

  // Export to PDF function
  const exportToPDF = async () => {
    if (
      !selectedGroup ||
      !selectedGroup.ingredients ||
      selectedGroup.ingredients.length === 0
    ) {
      return;
    }

    const tableHtml = `
      <table>
        <thead>
          <tr>
            <th>Ingredient</th>
            <th>Planned (kg)</th>
            <th>Actual (kg)</th>
            <th>Deviation (kg)</th>
            <th>Accuracy (%)</th>
            <th>Weightage (%)</th>
          </tr>
        </thead>
        <tbody>
          ${selectedGroup.ingredients
            .map(
              (row) => `
            <tr>
              <td>${row.ingredient}</td>
              <td>${row.planned}</td>
              <td>${row.actual}</td>
              <td>${row.deviation}</td>
              <td>${row.accuracy.toFixed(1)}</td>
              <td>${row.weightage}</td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>
    `;

    try {
      await generateEliteDairymenPDF({
        title: "Mix Accuracy Report",
        content: tableHtml,
        additionalInfo: `Group: ${selectedGroup.groupId} | Date: ${selectedGroup.createdAt || formatDisplayDate(date.toISOString())}`,
      });
    } catch (error) {
      // Optionally show a toast or alert here
    }
  };

  return (
    <View style={styles.container}>
      {/* Date Picker */}
      <View style={styles.dateInfoBar}>
        <TouchableOpacity
          style={styles.dateDisplay}
          onPress={() => setShowDatePicker(true)}
        >
          <Text style={styles.dateIcon}>📅</Text>
          <Text style={styles.dateText}>
            {formatDisplayDate(date.toISOString())}
          </Text>
        </TouchableOpacity>
        {showDatePicker && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={handleDateChange}
            maximumDate={new Date()}
          />
        )}
      </View>

      {/* Group List */}
      <ScrollView style={styles.scrollView}>
        <View style={styles.tableContainer}>
          <View style={[styles.tableRow, styles.headerCell]}>
            <Text style={[styles.tableCell, styles.headerText, { flex: 0.5 }]}>
              Sl No
            </Text>
            <Text style={[styles.tableCell, styles.headerText, { flex: 2 }]}>
              Groups
            </Text>
            <Text style={[styles.tableCell, styles.headerText, { flex: 2 }]}>
              Accuracy
            </Text>
            <Text
              style={[styles.tableCell, styles.headerText, { flex: 0.7 }]}
            ></Text>
          </View>
          {groups.map((g, idx) => (
            <View key={g.groupId} style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 0.5, color: "#000" }]}>
                {idx + 1}
              </Text>
              <Text style={[styles.tableCell, { flex: 2, color: "#000" }]}>
                {groupNames[g.groupId] || `Group ${g.groupId}`}
              </Text>
              <View style={[styles.tableCell, { flex: 2 }]}>
                <PieChart
                  data={[
                    {
                      value: g.overallAccuracy,
                      color: getAccuracyColor(g.overallAccuracy),
                    },
                    { value: 100 - g.overallAccuracy, color: "#e5e7eb" },
                  ]}
                  radius={28}
                  innerRadius={22}
                  showText
                  centerLabelComponent={() => (
                    <Text
                      style={{
                        color: "#222",
                        fontSize: 14,
                        fontWeight: "bold",
                      }}
                    >
                      {g.overallAccuracy ? g.overallAccuracy.toFixed(1) : 0}%
                    </Text>
                  )}
                />
              </View>
              <TouchableOpacity
                style={[styles.tableCell, { flex: 0.7 }]}
                onPress={() => setSelectedGroup(g)}
                disabled={!g.ingredients || g.ingredients.length === 0}
              >
                <Text
                  style={{
                    fontSize: 22,
                    color: "#6366f1",
                    opacity: g.ingredients?.length ? 1 : 0.3,
                  }}
                >
                  {">"}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Group Details Modal */}
      <Modal visible={!!selectedGroup} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setSelectedGroup(null)}
            >
              <Text style={{ fontSize: 20, color: "#ef4444" }}>✕</Text>
            </TouchableOpacity>
            {selectedGroup && (
              <>
                <Text style={styles.modalTitle}>
                  {groupNames[String(selectedGroup.groupId)]}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Date:{" "}
                  {selectedGroup.createdAt
                    ? formatDisplayDate(selectedGroup.createdAt)
                    : formatDisplayDate(date.toISOString())}
                </Text>
                <View style={styles.modalPieChart}>
                  <PieChart
                    data={[
                      {
                        value: selectedGroup.overallAccuracy,
                        color: getAccuracyColor(selectedGroup.overallAccuracy),
                      },
                      {
                        value: 100 - selectedGroup.overallAccuracy,
                        color: "#e5e7eb",
                      },
                    ]}
                    radius={38}
                    innerRadius={30}
                    showText
                    centerLabelComponent={() => (
                      <Text
                        style={{
                          color: "#222",
                          fontSize: 18,
                          fontWeight: "bold",
                        }}
                      >
                        {selectedGroup.overallAccuracy
                          ? selectedGroup.overallAccuracy.toFixed(1)
                          : 0}
                        %
                      </Text>
                    )}
                  />
                </View>
                {/* Export PDF Button */}
                <TouchableOpacity
                  style={{
                    backgroundColor: "#10b981",
                    padding: 12,
                    borderRadius: 8,
                    alignItems: "center",
                    marginVertical: 10,
                    opacity: !selectedGroup?.ingredients?.length ? 0.5 : 1,
                  }}
                  onPress={exportToPDF}
                  disabled={!selectedGroup?.ingredients?.length}
                >
                  <Text style={{ color: "#fff", fontWeight: "bold" }}>
                    Export PDF
                  </Text>
                </TouchableOpacity>
                {/* Ingredient Table */}
                <ScrollView horizontal>
                  <View>
                    <View style={[styles.tableRow, styles.headerCell]}>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 90 },
                        ]}
                      >
                        Ingredient
                      </Text>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 70 },
                        ]}
                      >
                        Planned (kg)
                      </Text>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 70 },
                        ]}
                      >
                        Actual (kg)
                      </Text>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 70 },
                        ]}
                      >
                        Deviation (kg)
                      </Text>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 70 },
                        ]}
                      >
                        Accuracy (%)
                      </Text>
                      <Text
                        style={[
                          styles.tableCell,
                          styles.headerText,
                          { minWidth: 70 },
                        ]}
                      >
                        Weightage (%)
                      </Text>
                    </View>
                    {selectedGroup.ingredients?.map((row, i) => (
                      <View key={i} style={styles.tableRow}>
                        <Text
                          style={[
                            styles.tableCell,
                            { minWidth: 90, color: "#000" },
                          ]}
                        >
                          {row.ingredient}
                        </Text>
                        <Text
                          style={[
                            styles.tableCell,
                            { minWidth: 70, color: "#000" },
                          ]}
                        >
                          {row.planned}
                        </Text>
                        <Text
                          style={[
                            styles.tableCell,
                            { minWidth: 70, color: "#000" },
                          ]}
                        >
                          {row.actual}
                        </Text>
                        <Text
                          style={[
                            styles.tableCell,
                            { minWidth: 70, color: "#000" },
                          ]}
                        >
                          {row.deviation}
                        </Text>
                        <Text
                          style={[
                            styles.tableCell,
                            {
                              minWidth: 70,
                              color: getAccuracyColor(row.accuracy),
                            },
                          ]}
                        >
                          {row.accuracy.toFixed(1)}
                        </Text>
                        <Text
                          style={[
                            styles.tableCell,
                            { minWidth: 70, color: "#000" },
                          ]}
                        >
                          {row.weightage}
                        </Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  dateInfoBar: {
    backgroundColor: "#fff",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    elevation: 2,
  },
  dateDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  dateIcon: { fontSize: 18, marginRight: 8 },
  dateText: { fontSize: 13, fontWeight: "600", color: "#374151" },
  scrollView: { flex: 1 },
  tableContainer: {
    margin: 16,
    backgroundColor: "#fff",
    borderRadius: 12,
    elevation: 4,
    overflow: "hidden",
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
  headerCell: { backgroundColor: "#667eea" },
  headerText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: screenWidth - 32,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    elevation: 8,
  },
  closeBtn: { position: "absolute", top: 10, right: 10, zIndex: 2 },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
    fontStyle: "italic",
    marginBottom: 10,
  },
  modalPieChart: { alignItems: "center", marginVertical: 10 },
});
