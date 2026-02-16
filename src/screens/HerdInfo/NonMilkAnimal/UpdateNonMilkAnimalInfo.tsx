// import { useIsOffline } from "@/src/hooks/useIsOffline";
// import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
// import { showToast } from "@/src/utils/toastUtil";
// import AsyncStorage from "@react-native-async-storage/async-storage";
// import DateTimePicker from "@react-native-community/datetimepicker";
// import { Picker } from "@react-native-picker/picker";
// import { useNavigation, useRoute } from "@react-navigation/native";
// import React, { useEffect, useRef, useState } from "react";
// import {
//   ActivityIndicator,
//   Keyboard,
//   KeyboardAvoidingView,
//   Platform,
//   ScrollView,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { API } from "../../../api/api";
// import { mutateWithQueue } from "../../../api/dataService";
// import InputField from "../../../components/InputField";

// type Section = "basic" | "pedigree" | "health" | null;

// interface HealthDetails {
//   bcs?: string;
//   dungScore?: string;
//   lameness?: string;
//   vaccination?: string[] | string;
//   congenitalAnomaly?: string;
//   lastDewormingDate?: string;
//   otherConditions?: string;
// }

// interface PedigreeDetails {
//   damNo?: string;
//   bullName?: string;
//   damPrevYieldKg?: string;
// }

// interface NonMilkAnimalDetails {
//   breed?: string;
//   bodyWeightKg?: string;
//   dateOfBirth?: string;
//   birthWeightKg?: string;
//   pedigree?: PedigreeDetails;
//   health?: HealthDetails;
// }

// // Helper function to calculate age from date of birth (months and days only)
// const calculateAge = (dateOfBirth: string | undefined): string => {
//   if (!dateOfBirth) return "-";
//   const dob = new Date(dateOfBirth);
//   const today = new Date();

//   let months =
//     (today.getFullYear() - dob.getFullYear()) * 12 +
//     (today.getMonth() - dob.getMonth());
//   let days = today.getDate() - dob.getDate();

//   if (days < 0) {
//     months--;
//     const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
//     days += lastMonth.getDate();
//   }

//   // Only show months and days
//   const parts = [];
//   if (months > 0) parts.push(`${months} month${months > 1 ? "s" : ""}`);
//   if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
//   return parts.length > 0 ? parts.join(", ") : "0 days";
// };

// export default function UpdateNonMilkAnimalInfo() {
//   const route = useRoute<any>();
//   const nav = useNavigation<any>();
//   const isOffline = useIsOffline();
//   const { animalNumber, groupId: routeGroupId } = route.params; // Extract groupId from route

//   const [details, setDetails] = useState<NonMilkAnimalDetails>({});
//   const [editing, setEditing] = useState<Section>(null);
//   const [editData, setEditData] = useState<NonMilkAnimalDetails>({});
//   const [userId, setUserId] = useState<number | null>(null);
//   const [groupId, setGroupId] = useState<number | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   // DATE PICKER
//   const [showDatePicker, setShowDatePicker] = useState(false);
//   const [showDewormPicker, setShowDewormPicker] = useState(false);
//   const [tempDate, setTempDate] = useState(new Date());

//   // Use ref to track component mount state
//   const isMountedRef = useRef(true);
//   const abortControllerRef = useRef<AbortController | null>(null);

//   // FIXED: Use consistent cache keys like other screens
//   const animalListCacheKey =
//     userId && (groupId || routeGroupId)
//       ? `animals_${userId}_${groupId || routeGroupId}`
//       : null;
//   const animalDetailCacheKey = `nonmilk_animal_${animalNumber}`;

//   console.log("update non-milk animal screen params:", {
//     routeParams: route.params,
//   });
//   console.log("offline status:", isOffline);
//   console.log("cache keys:", { animalListCacheKey, animalDetailCacheKey });

//   useEffect(() => {
//     nav.setOptions({ title: `Animal ${animalNumber}` });
//     loadUserData();

//     // Cleanup on unmount
//     return () => {
//       isMountedRef.current = false;
//       if (abortControllerRef.current) {
//         abortControllerRef.current.abort();
//       }
//     };
//   }, [animalNumber]);

//   useEffect(() => {
//     if (userId && isMountedRef.current) {
//       loadDetails();
//     }
//   }, [userId]);

//   const loadUserData = async () => {
//     try {
//       const userStr = await AsyncStorage.getItem("user");
//       if (userStr && isMountedRef.current) {
//         const user = JSON.parse(userStr);
//         setUserId(user.userId || user.id);
//       }
//     } catch (error) {
//       console.error("Error loading user data:", error);
//       if (isMountedRef.current) {
//         setError("Failed to load user data");
//       }
//     }
//   };
//   const loadDetails = async () => {
//     if (!isMountedRef.current) return;

//     try {
//       setLoading(true);
//       setError(null);

//       // Cancel any existing request
//       if (abortControllerRef.current) {
//         abortControllerRef.current.abort();
//       }

//       console.log("🔍 Loading animal details for:", animalNumber);

//       // STEP 1: Always try cache first (fast)
//       const cachedData = await getFromCache<{
//         details?: NonMilkAnimalDetails;
//         groupId?: number;
//       }>(animalDetailCacheKey);

//       if (cachedData?.data?.details && isMountedRef.current) {
//         console.log("🗂️ Found cached data:", cachedData.data);
//         setDetails(cachedData.data.details);
//         if (cachedData.data.groupId) {
//           setGroupId(cachedData.data.groupId);
//         }
//         setLoading(false); // Show cached data immediately
//       }

//       // STEP 2: Handle offline mode - use cache only
//       if (isOffline) {
//         console.log("📱 Offline mode - using cached data only");

//         if (!cachedData?.data?.details) {
//           console.log("No cached data available in offline mode");
//           setDetails({});
//           const routeGroupId = route.params?.groupId;
//           if (routeGroupId) {
//             setGroupId(routeGroupId);
//           }
//         }
//         setLoading(false);
//         return;
//       }

//       // STEP 3: Online mode - fetch fresh data (but don't block UI with cached data)
//       if (!isOffline) {
//         console.log("🌐 Online mode - fetching fresh data...");

//         abortControllerRef.current = new AbortController();

//         const timeoutId = setTimeout(() => {
//           if (abortControllerRef.current) {
//             abortControllerRef.current.abort();
//           }
//         }, 5000);

//         try {
//           const res = await API.get(`/animals/${animalNumber}`, {
//             signal: abortControllerRef.current.signal,
//           });

//           clearTimeout(timeoutId);

//           if (!isMountedRef.current) return;

//           console.log("✅ Network data received:", res.data);

//           let d: NonMilkAnimalDetails = res.data.details || {};

//           // Parse details if it's a JSON string
//           if (typeof d === "string") {
//             try {
//               d = JSON.parse(d);
//             } catch (parseError) {
//               console.error("Error parsing details JSON:", parseError);
//               d = {};
//             }
//           }

//           // Store groupId from the response
//           if (res.data.groupId) {
//             setGroupId(res.data.groupId);
//           }

//           // Normalize vaccination data
//           if (d.health?.vaccination && !Array.isArray(d.health.vaccination)) {
//             d.health.vaccination = d.health.vaccination
//               .split(",")
//               .map((v: string) => v.trim())
//               .filter(Boolean);
//           }

//           setDetails(d);

//           // Update cache with fresh data
//           const cacheData = {
//             animalNumber,
//             groupId: res.data.groupId,
//             userId,
//             details: d,
//           };
//           await saveToCache(animalDetailCacheKey, cacheData);
//           console.log("💾 Cache updated with fresh network data");

//           setLoading(false);
//         } catch (fetchError: any) {
//           clearTimeout(timeoutId);

//           if (!isMountedRef.current) return;

//           if (fetchError.name === "AbortError") {
//             console.log("⚠️ Network request was cancelled");
//             return;
//           }

//           console.error("❌ Network request failed:", fetchError);

//           if (!cachedData?.data?.details) {
//             setError("Failed to load animal details");
//             showToast({
//               type: "error",
//               text1: "Error",
//               text2:
//                 "Failed to load animal details. Please check your connection.",
//             });
//           } else {
//             showToast({
//               type: "info",
//               text1: "Using Cached Data",
//               text2: "Showing offline data. Network request failed.",
//             });
//           }

//           setLoading(false);
//         }
//       }
//     } catch (error: any) {
//       if (!isMountedRef.current) return;

//       console.error("❌ Error in loadDetails:", error);
//       setLoading(false);
//       setError("Failed to load animal details");

//       showToast({
//         type: "error",
//         text1: "Error",
//         text2: "Failed to load animal details",
//       });
//     }
//   };
//   const startEdit = (section: Section) => {
//     if (saving) return;

//     setEditing(section);

//     // Simple copy using spread operator
//     const copyDetails: NonMilkAnimalDetails = {
//       ...details,
//       pedigree: details.pedigree ? { ...details.pedigree } : undefined,
//       health: details.health
//         ? {
//             ...details.health,
//             vaccination: Array.isArray(details.health.vaccination)
//               ? [...details.health.vaccination]
//               : details.health.vaccination,
//           }
//         : undefined,
//     };

//     setEditData(copyDetails);
//   };

//   const cancelEdit = () => {
//     setEditing(null);
//     setEditData({});
//     setShowDatePicker(false);
//     setShowDewormPicker(false);
//   };

//   const validateEditData = (section: Section): boolean => {
//     try {
//       // Age validation for groups 4-7 when updating basic info (birth date)
//       if (section === "basic") {
//         const birthDateStr = editData.dateOfBirth;
//         if (birthDateStr) {
//           const birth = new Date(birthDateStr);
//           const today = new Date();
//           const ageDays = Math.floor(
//             (today.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24),
//           );

//           if (groupId === 4) {
//             if (isNaN(ageDays) || ageDays < 0 || ageDays > 59) {
//               showToast({
//                 type: "error",
//                 text1: "Validation Error",
//                 text2:
//                   "For group 4, animal age must be between 0 and 2 months (0–59 days old).",
//               });
//               return false;
//             }
//           } else if (groupId === 5) {
//             if (isNaN(ageDays) || ageDays < 60 || ageDays > 179) {
//               showToast({
//                 type: "error",
//                 text1: "Validation Error",
//                 text2:
//                   "For group 5, animal age must be between 3 and 6 months (60–179 days old).",
//               });
//               return false;
//             }
//           } else if (groupId === 6) {
//             if (isNaN(ageDays) || ageDays < 180 || ageDays > 364) {
//               showToast({
//                 type: "error",
//                 text1: "Validation Error",
//                 text2:
//                   "For group 6, animal age must be between 6 and 12 months (180–364 days old).",
//               });
//               return false;
//             }
//           } else if (groupId === 7) {
//             if (isNaN(ageDays) || ageDays < 365 || ageDays > 729) {
//               showToast({
//                 type: "error",
//                 text1: "Validation Error",
//                 text2:
//                   "For group 7, animal age must be between 12 and 24 months (365–729 days old).",
//               });
//               return false;
//             }
//           }
//         }
//       }

//       // Health score validation
//       if (section === "health" && editData.health) {
//         const health = editData.health;

//         if (health.bcs && health.bcs !== "") {
//           const bcs = Number(health.bcs);
//           if (isNaN(bcs) || bcs < 1 || bcs > 5) {
//             showToast({
//               type: "error",
//               text1: "Validation Error",
//               text2: "BCS must be between 1-5",
//             });
//             return false;
//           }
//         }

//         if (health.dungScore && health.dungScore !== "") {
//           const dungScore = Number(health.dungScore);
//           if (isNaN(dungScore) || dungScore < 1 || dungScore > 5) {
//             showToast({
//               type: "error",
//               text1: "Validation Error",
//               text2: "Dung Score must be between 1-5",
//             });
//             return false;
//           }
//         }

//         if (health.lameness && health.lameness !== "") {
//           const lameness = Number(health.lameness);
//           if (isNaN(lameness) || lameness < 1 || lameness > 5) {
//             showToast({
//               type: "error",
//               text1: "Validation Error",
//               text2: "Lameness Score must be between 1-5",
//             });
//             return false;
//           }
//         }
//       }

//       return true;
//     } catch (error) {
//       showToast({
//         type: "error",
//         text1: "Validation Error",
//         text2: "Invalid data format",
//       });
//       return false;
//     }
//   };

//   const saveSection = async (section: Section) => {
//     if (!userId || !groupId || !section) {
//       showToast({
//         type: "error",
//         text1: "Error",
//         text2: "Missing required information",
//       });
//       return;
//     }

//     if (!validateEditData(section)) {
//       return;
//     }

//     if (saving) return;

//     setSaving(true);

//     try {
//       // Always send complete data to prevent overwriting other sections
//       const payload: NonMilkAnimalDetails = {
//         breed: section === "basic" ? editData.breed : details.breed,
//         bodyWeightKg:
//           section === "basic" ? editData.bodyWeightKg : details.bodyWeightKg,
//         dateOfBirth:
//           section === "basic" ? editData.dateOfBirth : details.dateOfBirth,
//         birthWeightKg:
//           section === "basic" ? editData.birthWeightKg : details.birthWeightKg,
//         pedigree: section === "pedigree" ? editData.pedigree : details.pedigree,
//         health: section === "health" ? editData.health : details.health,
//       };

//       console.log("Saving section:", section, "with payload:", payload);

//       // FIXED: Create optimistic data with proper structure like other screens
//       const optimisticData = {
//         id: animalNumber, // Use animalNumber as ID for updates
//         animalNumber,
//         groupId,
//         userId,
//         details: payload,
//         // Include individual fields for display compatibility
//         ...payload,
//         // Add identifiers for deduplication
//         _isPending: isOffline,
//         _addedAt: new Date().toISOString(),
//         _optimisticId: `${animalNumber}_${userId}_${groupId}_${Date.now()}`,
//       };

//       // Network payload structure
//       const networkPayload = {
//         animalNumber,
//         userId,
//         groupId,
//         details: payload,
//       };

//       console.log("Using unified mutateWithQueue approach");

//       // FIXED: Use unified mutateWithQueue approach like other screens
//       await mutateWithQueue(
//         "/animals/update-details",
//         networkPayload,
//         "PUT",
//         optimisticData,
//         animalListCacheKey ?? undefined, // Use the animals list cache key for consistency
//       );

//       // FIXED: Update detail cache consistently
//       const detailCacheData = {
//         animalNumber,
//         groupId,
//         userId,
//         details: payload,
//       };
//       await saveToCache(animalDetailCacheKey, detailCacheData);

//       console.log("Save operation completed successfully");

//       if (!isMountedRef.current) return;

//       setDetails(payload);
//       setEditing(null);
//       setShowDatePicker(false);
//       setShowDewormPicker(false);

//       showToast({
//         type: "success",
//         text1: "Success",
//         text2: "Details updated successfully",
//       });
//     } catch (error: any) {
//       console.error("Error saving details:", error);

//       if (!isMountedRef.current) return;

//       const errorMessage =
//         error.response?.data?.error ||
//         error.message ||
//         "Failed to save details. Please try again.";

//       showToast({
//         type: "error",
//         text1: "Save Error",
//         text2: errorMessage,
//       });
//     } finally {
//       if (isMountedRef.current) {
//         setSaving(false);
//       }
//     }
//   };

//   const SectionHeader = ({
//     title,
//     section,
//   }: {
//     title: string;
//     section: Section;
//   }) => (
//     <View style={styles.sectionHeader}>
//       <Text style={styles.sectionTitle}>{title}</Text>
//       {editing !== section && (
//         <TouchableOpacity
//           onPress={() => startEdit(section)}
//           disabled={saving || loading}
//           style={[saving && { opacity: 0.5 }]}
//         >
//           <Text style={styles.editIcon}>✏️</Text>
//         </TouchableOpacity>
//       )}
//     </View>
//   );

//   // Error boundary
//   if (error && !loading) {
//     return (
//       <View style={[styles.container, styles.centerContent]}>
//         <Text style={styles.errorText}>{error}</Text>
//         <TouchableOpacity
//           style={styles.retryButton}
//           onPress={() => {
//             setError(null);
//             loadDetails();
//           }}
//         >
//           <Text style={styles.retryButtonText}>Retry</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   if (loading) {
//     return (
//       <View style={[styles.container, styles.centerContent]}>
//         <ActivityIndicator size="large" color="#2563EB" />
//         <Text style={styles.loadingText}>Loading animal details...</Text>
//       </View>
//     );
//   }

//   return (
//     <KeyboardAvoidingView
//       style={{ flex: 1 }}
//       behavior={Platform.OS === "ios" ? "padding" : "height"}
//     >
//       <ScrollView
//         style={styles.container}
//         contentContainerStyle={{ paddingBottom: 40 }}
//         keyboardShouldPersistTaps="handled"
//       >
//         <Text style={styles.title}>Animal {animalNumber}</Text>

//         {/* Offline Indicator */}
//         {isOffline && (
//           <View style={styles.offlineIndicator}>
//             <Text style={styles.offlineText}>
//               📱 Offline Mode - Changes will sync when online
//             </Text>
//           </View>
//         )}

//         {/* ================= BASIC ================= */}
//         <SectionHeader title="Basic Information" section="basic" />

//         {editing !== "basic" ? (
//           <>
//             <Text style={styles.displayText}>
//               Breed: {details.breed || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Age: {calculateAge(details.dateOfBirth)}
//             </Text>
//             <Text style={styles.displayText}>
//               Birth Weight: {details.birthWeightKg || "-"} kg
//             </Text>
//             <Text style={styles.displayText}>
//               Current Weight: {details.bodyWeightKg || "-"} kg
//             </Text>
//             <Text style={styles.displayText}>
//               Date of Birth: {details.dateOfBirth || "-"}
//             </Text>
//           </>
//         ) : (
//           <>
//             <View style={styles.pickerWrapper}>
//               <Text style={styles.pickerLabel}>Breed</Text>
//               <Picker
//                 selectedValue={editData.breed}
//                 onValueChange={(value) =>
//                   setEditData({ ...editData, breed: value })
//                 }
//                 style={styles.picker}
//                 enabled={!saving}
//               >
//                 <Picker.Item label="Select Breed" value="" />
//                 <Picker.Item label="HF" value="HF" />
//                 <Picker.Item label="Jersey" value="Jersey" />
//                 <Picker.Item label="Crossbred" value="Crossbred" />
//                 <Picker.Item label="Desi" value="Desi" />
//                 <Picker.Item
//                   label="Buffalo (High Milk)"
//                   value="Buffalo High Milk"
//                 />
//                 <Picker.Item
//                   label="Buffalo (Low Milk)"
//                   value="Buffalo Low Milk"
//                 />
//               </Picker>
//             </View>

//             <InputField
//               label="Birth Weight (kg)"
//               placeholder="Enter birth weight in kg"
//               keyboardType="decimal-pad"
//               value={editData.birthWeightKg || ""}
//               onChangeText={(v) =>
//                 setEditData({ ...editData, birthWeightKg: v })
//               }
//               editable={!saving}
//             />

//             <InputField
//               label="Current Body Weight (kg)"
//               placeholder="Enter current weight in kg"
//               keyboardType="decimal-pad"
//               value={editData.bodyWeightKg || ""}
//               onChangeText={(v) =>
//                 setEditData({ ...editData, bodyWeightKg: v })
//               }
//               editable={!saving}
//             />

//             {/* DATE FIELD */}
//             <TouchableOpacity
//               onPress={() => {
//                 if (!saving) {
//                   Keyboard.dismiss();
//                   setShowDatePicker(true);
//                 }
//               }}
//               disabled={saving}
//             >
//               <InputField
//                 label="Date of Birth"
//                 placeholder="Tap to select date"
//                 value={editData.dateOfBirth || ""}
//                 onChangeText={() => {}}
//                 editable={false}
//                 pointerEvents="none"
//               />
//             </TouchableOpacity>

//             <View style={styles.buttonRow}>
//               <TouchableOpacity
//                 style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={cancelEdit}
//               >
//                 <Text style={styles.cancelText}>Cancel</Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={[styles.saveBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={() => saveSection("basic")}
//               >
//                 {saving ? (
//                   <ActivityIndicator size="small" color="#fff" />
//                 ) : (
//                   <Text style={styles.saveText}>Save</Text>
//                 )}
//               </TouchableOpacity>
//             </View>
//           </>
//         )}

//         {/* ================= PEDIGREE ================= */}
//         <SectionHeader title="Pedigree" section="pedigree" />

//         {editing !== "pedigree" ? (
//           <>
//             <Text style={styles.displayText}>
//               Dam No: {details?.pedigree?.damNo || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Bull Name: {details?.pedigree?.bullName || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Dam&apos;s Previous Yield:{" "}
//               {details?.pedigree?.damPrevYieldKg || "-"} kg
//             </Text>
//           </>
//         ) : (
//           <>
//             <InputField
//               label="Dam No"
//               placeholder="Enter dam number"
//               value={editData.pedigree?.damNo || ""}
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   pedigree: { ...editData.pedigree, damNo: v },
//                 })
//               }
//               editable={!saving}
//             />
//             <InputField
//               label="Bull Name"
//               placeholder="Enter bull name"
//               value={editData.pedigree?.bullName || ""}
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   pedigree: { ...editData.pedigree, bullName: v },
//                 })
//               }
//               editable={!saving}
//             />
//             <InputField
//               label="Dam's Previous Yield (kg)"
//               placeholder="Enter yield in kg"
//               keyboardType="decimal-pad"
//               value={editData.pedigree?.damPrevYieldKg || ""}
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   pedigree: { ...editData.pedigree, damPrevYieldKg: v },
//                 })
//               }
//               editable={!saving}
//             />

//             <View style={styles.buttonRow}>
//               <TouchableOpacity
//                 style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={cancelEdit}
//               >
//                 <Text style={styles.cancelText}>Cancel</Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={[styles.saveBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={() => saveSection("pedigree")}
//               >
//                 {saving ? (
//                   <ActivityIndicator size="small" color="#fff" />
//                 ) : (
//                   <Text style={styles.saveText}>Save</Text>
//                 )}
//               </TouchableOpacity>
//             </View>
//           </>
//         )}

//         {/* ================= HEALTH ================= */}
//         <SectionHeader title="Health Parameters" section="health" />

//         {editing !== "health" ? (
//           <>
//             <Text style={styles.displayText}>
//               BCS: {details?.health?.bcs || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Dung Score: {details?.health?.dungScore || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Lameness: {details?.health?.lameness || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Congenital Anomaly: {details?.health?.congenitalAnomaly || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Last Deworming Date: {details?.health?.lastDewormingDate || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Vaccination:{" "}
//               {Array.isArray(details?.health?.vaccination)
//                 ? details.health.vaccination.join(", ")
//                 : details?.health?.vaccination || "-"}
//             </Text>
//             <Text style={styles.displayText}>
//               Other Conditions: {details?.health?.otherConditions || "-"}
//             </Text>
//           </>
//         ) : (
//           <>
//             <InputField
//               label="BCS (1-5)"
//               placeholder="Enter body condition score"
//               keyboardType="number-pad"
//               value={editData.health?.bcs || ""}
//               onChangeText={(v) => {
//                 if (
//                   v === "" ||
//                   (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
//                 ) {
//                   setEditData({
//                     ...editData,
//                     health: { ...editData.health, bcs: v },
//                   });
//                 }
//               }}
//               editable={!saving}
//             />

//             <InputField
//               label="Dung Score (1-5)"
//               placeholder="Enter dung score"
//               keyboardType="number-pad"
//               value={editData.health?.dungScore || ""}
//               onChangeText={(v) => {
//                 if (
//                   v === "" ||
//                   (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
//                 ) {
//                   setEditData({
//                     ...editData,
//                     health: { ...editData.health, dungScore: v },
//                   });
//                 }
//               }}
//               editable={!saving}
//             />

//             <InputField
//               label="Lameness (1-5)"
//               placeholder="Enter lameness score"
//               keyboardType="number-pad"
//               value={editData.health?.lameness || ""}
//               onChangeText={(v) => {
//                 if (
//                   v === "" ||
//                   (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
//                 ) {
//                   setEditData({
//                     ...editData,
//                     health: { ...editData.health, lameness: v },
//                   });
//                 }
//               }}
//               editable={!saving}
//             />

//             <InputField
//               label="Congenital Anomaly"
//               placeholder="Enter anomaly"
//               value={editData.health?.congenitalAnomaly || ""}
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   health: { ...editData.health, congenitalAnomaly: v },
//                 })
//               }
//               editable={!saving}
//             />

//             {/* DEWORMING DATE */}
//             <TouchableOpacity
//               onPress={() => {
//                 if (!saving) {
//                   Keyboard.dismiss();
//                   setShowDewormPicker(true);
//                 }
//               }}
//               disabled={saving}
//             >
//               <InputField
//                 label="Last Deworming Date"
//                 placeholder="Tap to select date"
//                 value={editData.health?.lastDewormingDate || ""}
//                 onChangeText={() => {}}
//                 editable={false}
//                 pointerEvents="none"
//               />
//             </TouchableOpacity>

//             <InputField
//               label="Vaccination"
//               placeholder="Enter vaccination (comma separated)"
//               value={
//                 Array.isArray(editData.health?.vaccination)
//                   ? editData.health.vaccination.join(", ")
//                   : editData.health?.vaccination || ""
//               }
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   health: {
//                     ...editData.health,
//                     vaccination: v
//                       .split(",")
//                       .map((item) => item.trim())
//                       .filter(Boolean),
//                   },
//                 })
//               }
//               editable={!saving}
//             />

//             <InputField
//               label="Other Conditions"
//               placeholder="Enter other health conditions"
//               value={editData.health?.otherConditions || ""}
//               onChangeText={(v) =>
//                 setEditData({
//                   ...editData,
//                   health: { ...editData.health, otherConditions: v },
//                 })
//               }
//               multiline
//               editable={!saving}
//             />

//             <View style={styles.buttonRow}>
//               <TouchableOpacity
//                 style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={cancelEdit}
//               >
//                 <Text style={styles.cancelText}>Cancel</Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={[styles.saveBtn, saving && { opacity: 0.5 }]}
//                 disabled={saving}
//                 onPress={() => saveSection("health")}
//               >
//                 {saving ? (
//                   <ActivityIndicator size="small" color="#fff" />
//                 ) : (
//                   <Text style={styles.saveText}>Save</Text>
//                 )}
//               </TouchableOpacity>
//             </View>
//           </>
//         )}
//       </ScrollView>

//       {/* DATE PICKER */}
//       {showDatePicker && !saving && Platform.OS === "ios" && (
//         <View style={styles.datePickerOverlay}>
//           <View style={styles.datePickerBox}>
//             <DateTimePicker
//               value={tempDate}
//               mode="date"
//               display="spinner"
//               onChange={(event, selectedDate) => {
//                 if (selectedDate) {
//                   setTempDate(selectedDate);
//                 }
//               }}
//             />
//             <TouchableOpacity
//               style={styles.saveBtn}
//               onPress={() => {
//                 setEditData({
//                   ...editData,
//                   dateOfBirth: tempDate.toISOString().split("T")[0],
//                 });
//                 setShowDatePicker(false);
//               }}
//             >
//               <Text style={styles.saveText}>Done</Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       )}

//       {showDatePicker && !saving && Platform.OS === "android" && (
//         <DateTimePicker
//           value={tempDate}
//           mode="date"
//           display="default"
//           onChange={(event, selectedDate) => {
//             setShowDatePicker(false);
//             if (event.type === "set" && selectedDate) {
//               setEditData({
//                 ...editData,
//                 dateOfBirth: selectedDate.toISOString().split("T")[0],
//               });
//             }
//           }}
//         />
//       )}

//       {/* DEWORMING DATE PICKER */}
//       {showDewormPicker && !saving && Platform.OS === "ios" && (
//         <View style={styles.datePickerOverlay}>
//           <View style={styles.datePickerBox}>
//             <DateTimePicker
//               value={tempDate}
//               mode="date"
//               display="spinner"
//               onChange={(event, selectedDate) => {
//                 if (selectedDate) {
//                   setTempDate(selectedDate);
//                 }
//               }}
//             />
//             <TouchableOpacity
//               style={styles.saveBtn}
//               onPress={() => {
//                 setEditData({
//                   ...editData,
//                   health: {
//                     ...editData.health,
//                     lastDewormingDate: tempDate.toISOString().split("T")[0],
//                   },
//                 });
//                 setShowDewormPicker(false);
//               }}
//             >
//               <Text style={styles.saveText}>Done</Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       )}

//       {showDewormPicker && !saving && Platform.OS === "android" && (
//         <DateTimePicker
//           value={tempDate}
//           mode="date"
//           display="default"
//           onChange={(event, selectedDate) => {
//             setShowDewormPicker(false);
//             if (event.type === "set" && selectedDate) {
//               setEditData({
//                 ...editData,
//                 health: {
//                   ...editData.health,
//                   lastDewormingDate: selectedDate.toISOString().split("T")[0],
//                 },
//               });
//             }
//           }}
//         />
//       )}
//     </KeyboardAvoidingView>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     padding: 20,
//     backgroundColor: "#F3F4F6",
//   },

//   title: {
//     fontSize: 24,
//     fontWeight: "700",
//     marginBottom: 20,
//     color: "#111827",
//   },

//   offlineIndicator: {
//     backgroundColor: "#FEF3C7",
//     padding: 12,
//     borderRadius: 8,
//     marginBottom: 16,
//     alignItems: "center",
//   },

//   offlineText: {
//     fontSize: 14,
//     color: "#92400E",
//     fontWeight: "500",
//   },

//   centerContent: {
//     flex: 1,
//     justifyContent: "center",
//     alignItems: "center",
//   },

//   loadingText: {
//     marginTop: 10,
//     fontSize: 16,
//     color: "#666",
//   },

//   errorText: {
//     fontSize: 16,
//     color: "#ef4444",
//     textAlign: "center",
//     marginBottom: 20,
//     paddingHorizontal: 20,
//   },

//   retryButton: {
//     backgroundColor: "#2563EB",
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderRadius: 8,
//   },

//   retryButtonText: {
//     color: "#fff",
//     fontWeight: "600",
//   },

//   sectionHeader: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     marginTop: 24,
//     marginBottom: 8,
//   },

//   sectionTitle: {
//     fontSize: 18,
//     fontWeight: "700",
//     color: "#0F172A",
//     paddingBottom: 6,
//     borderBottomWidth: 2,
//     borderBottomColor: "#FBBF24",
//     flex: 1,
//     marginRight: 10,
//   },

//   editIcon: {
//     fontSize: 18,
//     padding: 5,
//   },

//   displayText: {
//     fontSize: 16,
//     color: "#374151",
//     marginBottom: 8,
//     paddingVertical: 4,
//   },

//   pickerWrapper: {
//     backgroundColor: "#fff",
//     borderWidth: 1,
//     borderColor: "#d1d5db",
//     borderRadius: 10,
//     marginVertical: 10,
//     overflow: "hidden",
//   },

//   pickerLabel: {
//     fontSize: 16,
//     fontWeight: "500",
//     color: "#000",
//     paddingHorizontal: 12,
//     paddingTop: 8,
//   },

//   picker: {
//     color: "#111827",
//     backgroundColor: "#fff",
//   },

//   buttonRow: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     marginTop: 12,
//     gap: 10,
//   },

//   saveBtn: {
//     backgroundColor: "#2563EB",
//     padding: 14,
//     borderRadius: 10,
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//     minHeight: 48,
//   },

//   cancelBtn: {
//     backgroundColor: "#6b7280",
//     padding: 14,
//     borderRadius: 10,
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//     minHeight: 48,
//   },

//   saveText: {
//     color: "#fff",
//     textAlign: "center",
//     fontWeight: "700",
//   },

//   cancelText: {
//     color: "#fff",
//     textAlign: "center",
//     fontWeight: "700",
//   },

//   datePickerOverlay: {
//     position: "absolute",
//     left: 0,
//     right: 0,
//     bottom: 0,
//     backgroundColor: "rgba(0,0,0,0.3)",
//     padding: 10,
//   },

//   datePickerBox: {
//     backgroundColor: "#fff",
//     borderRadius: 12,
//     padding: 10,
//   },
// });
import { useIsOffline } from "@/src/hooks/useIsOffline";
import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { API } from "../../../api/api";
import { mutateWithQueue } from "../../../api/dataService";
import InputField from "../../../components/InputField";

type Section = "basic" | "pedigree" | "health" | null;

interface HealthDetails {
  bcs?: string;
  dungScore?: string;
  lameness?: string;
  vaccination?: string[] | string;
  congenitalAnomaly?: string;
  lastDewormingDate?: string;
  otherConditions?: string;
}

interface PedigreeDetails {
  damNo?: string;
  bullName?: string;
  damPrevYieldKg?: string;
}

interface NonMilkAnimalDetails {
  breed?: string;
  bodyWeightKg?: string;
  dateOfBirth?: string;
  birthWeightKg?: string;
  pedigree?: PedigreeDetails;
  health?: HealthDetails;
}

// Helper function to calculate age from date of birth (months and days only)
const calculateAge = (dateOfBirth: string | undefined): string => {
  if (!dateOfBirth) return "-";
  const dob = new Date(dateOfBirth);
  const today = new Date();

  let months =
    (today.getFullYear() - dob.getFullYear()) * 12 +
    (today.getMonth() - dob.getMonth());
  let days = today.getDate() - dob.getDate();

  if (days < 0) {
    months--;
    const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
    days += lastMonth.getDate();
  }

  // Only show months and days
  const parts = [];
  if (months > 0) parts.push(`${months} month${months > 1 ? "s" : ""}`);
  if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
  return parts.length > 0 ? parts.join(", ") : "0 days";
};

export default function UpdateNonMilkAnimalInfo() {
  // Manual move group UI state
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [selectedMoveGroup, setSelectedMoveGroup] = useState<number | null>(
    null,
  );
  const [moveLoading, setMoveLoading] = useState(false);

  // Manual move options
  const manualMoveOptions: { [key: number]: number[] } = {
    8: [9, 1, 2, 3],
    9: [1, 2, 3],
  };

  // Move group handler
  const handleMoveGroup = async () => {
    if (!animalNumber || !userId || !selectedMoveGroup) return;
    setMoveLoading(true);
    try {
      const res = await API.put("/animals/manual-move-group", {
        animalNumber,
        userId,
        targetGroupId: selectedMoveGroup,
      });
      const data = res.data;
      if (res.status >= 200 && res.status < 300) {
        showToast({
          type: "success",
          text1: "Success",
          text2: "Animal moved to group " + selectedMoveGroup,
        });
        setGroupId(selectedMoveGroup);
        setShowMoveModal(false);
        // Optionally reload details
        loadDetails();
      } else {
        showToast({
          type: "error",
          text1: "Move Error",
          text2: data.message || "Failed to move group",
        });
      }
    } catch (err) {
      showToast({
        type: "error",
        text1: "Move Error",
        text2: "Failed to move group",
      });
    } finally {
      setMoveLoading(false);
    }
  };
  const route = useRoute<any>();
  const nav = useNavigation<any>();
  const isOffline = useIsOffline();
  const { animalNumber, groupId: routeGroupId } = route.params; // Extract groupId from route

  const [details, setDetails] = useState<NonMilkAnimalDetails>({});
  const [editing, setEditing] = useState<Section>(null);
  const [editData, setEditData] = useState<NonMilkAnimalDetails>({});
  const [userId, setUserId] = useState<number | null>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // DATE PICKER
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDewormPicker, setShowDewormPicker] = useState(false);
  const [tempDate, setTempDate] = useState(new Date());

  // Use ref to track component mount state
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  // FIXED: Use consistent cache keys like other screens
  const animalListCacheKey =
    userId && (groupId || routeGroupId)
      ? `animals_${userId}_${groupId || routeGroupId}`
      : null;
  const animalDetailCacheKey = `nonmilk_animal_${animalNumber}`;

  console.log("update non-milk animal screen params:", {
    routeParams: route.params,
  });
  console.log("offline status:", isOffline);
  console.log("cache keys:", { animalListCacheKey, animalDetailCacheKey });

  useEffect(() => {
    nav.setOptions({ title: `Animal ${animalNumber}` });
    loadUserData();

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [animalNumber]);

  useEffect(() => {
    if (userId && isMountedRef.current) {
      loadDetails();
    }
  }, [userId]);

  const loadUserData = async () => {
    try {
      const userStr = await AsyncStorage.getItem("user");
      if (userStr && isMountedRef.current) {
        const user = JSON.parse(userStr);
        setUserId(user.userId || user.id);
      }
    } catch (error) {
      console.error("Error loading user data:", error);
      if (isMountedRef.current) {
        setError("Failed to load user data");
      }
    }
  };
  const loadDetails = async () => {
    if (!isMountedRef.current) return;

    try {
      setLoading(true);
      setError(null);

      // Cancel any existing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      console.log("🔍 Loading animal details for:", animalNumber);

      // STEP 1: Always try cache first (fast)
      const cachedData = await getFromCache<{
        details?: NonMilkAnimalDetails;
        groupId?: number;
      }>(animalDetailCacheKey);

      if (cachedData?.data?.details && isMountedRef.current) {
        console.log("🗂️ Found cached data:", cachedData.data);
        setDetails(cachedData.data.details);
        if (cachedData.data.groupId) {
          setGroupId(cachedData.data.groupId);
        }
        setLoading(false); // Show cached data immediately
      }

      // STEP 2: Handle offline mode - use cache only
      if (isOffline) {
        console.log("📱 Offline mode - using cached data only");

        if (!cachedData?.data?.details) {
          console.log("No cached data available in offline mode");
          setDetails({});
          const routeGroupId = route.params?.groupId;
          if (routeGroupId) {
            setGroupId(routeGroupId);
          }
        }
        setLoading(false);
        return;
      }

      // STEP 3: Online mode - fetch fresh data (but don't block UI with cached data)
      if (!isOffline) {
        console.log("🌐 Online mode - fetching fresh data...");

        abortControllerRef.current = new AbortController();

        const timeoutId = setTimeout(() => {
          if (abortControllerRef.current) {
            abortControllerRef.current.abort();
          }
        }, 5000);

        try {
          const res = await API.get(`/animals/${animalNumber}`, {
            signal: abortControllerRef.current.signal,
          });

          clearTimeout(timeoutId);

          if (!isMountedRef.current) return;

          console.log("✅ Network data received:", res.data);

          let d: NonMilkAnimalDetails = res.data.details || {};

          // Parse details if it's a JSON string
          if (typeof d === "string") {
            try {
              d = JSON.parse(d);
            } catch (parseError) {
              console.error("Error parsing details JSON:", parseError);
              d = {};
            }
          }

          // Store groupId from the response
          if (res.data.groupId) {
            setGroupId(res.data.groupId);
          }

          // Normalize vaccination data
          if (d.health?.vaccination && !Array.isArray(d.health.vaccination)) {
            d.health.vaccination = d.health.vaccination
              .split(",")
              .map((v: string) => v.trim())
              .filter(Boolean);
          }

          setDetails(d);

          // Update cache with fresh data
          const cacheData = {
            animalNumber,
            groupId: res.data.groupId,
            userId,
            details: d,
          };
          await saveToCache(animalDetailCacheKey, cacheData);
          console.log("💾 Cache updated with fresh network data");

          setLoading(false);
        } catch (fetchError: any) {
          clearTimeout(timeoutId);

          if (!isMountedRef.current) return;

          if (fetchError.name === "AbortError") {
            console.log("⚠️ Network request was cancelled");
            return;
          }

          console.error("❌ Network request failed:", fetchError);

          if (!cachedData?.data?.details) {
            setError("Failed to load animal details");
            showToast({
              type: "error",
              text1: "Error",
              text2:
                "Failed to load animal details. Please check your connection.",
            });
          } else {
            showToast({
              type: "info",
              text1: "Using Cached Data",
              text2: "Showing offline data. Network request failed.",
            });
          }

          setLoading(false);
        }
      }
    } catch (error: any) {
      if (!isMountedRef.current) return;

      console.error("❌ Error in loadDetails:", error);
      setLoading(false);
      setError("Failed to load animal details");

      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load animal details",
      });
    }
  };
  const startEdit = (section: Section) => {
    if (saving) return;

    setEditing(section);

    // Simple copy using spread operator
    const copyDetails: NonMilkAnimalDetails = {
      ...details,
      pedigree: details.pedigree ? { ...details.pedigree } : undefined,
      health: details.health
        ? {
            ...details.health,
            vaccination: Array.isArray(details.health.vaccination)
              ? [...details.health.vaccination]
              : details.health.vaccination,
          }
        : undefined,
    };

    setEditData(copyDetails);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditData({});
    setShowDatePicker(false);
    setShowDewormPicker(false);
  };

  const validateEditData = (section: Section): boolean => {
    try {
      // Age validation for groups 4-7 when updating basic info (birth date)
      if (section === "basic") {
        const birthDateStr = editData.dateOfBirth;
        if (birthDateStr) {
          const birth = new Date(birthDateStr);
          const today = new Date();
          const ageDays = Math.floor(
            (today.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24),
          );

          if (groupId === 4) {
            if (isNaN(ageDays) || ageDays < 0 || ageDays > 59) {
              showToast({
                type: "error",
                text1: "Validation Error",
                text2:
                  "For group 4, animal age must be between 0 and 2 months (0–59 days old).",
              });
              return false;
            }
          } else if (groupId === 5) {
            if (isNaN(ageDays) || ageDays < 60 || ageDays > 179) {
              showToast({
                type: "error",
                text1: "Validation Error",
                text2:
                  "For group 5, animal age must be between 3 and 6 months (60–179 days old).",
              });
              return false;
            }
          } else if (groupId === 6) {
            if (isNaN(ageDays) || ageDays < 180 || ageDays > 364) {
              showToast({
                type: "error",
                text1: "Validation Error",
                text2:
                  "For group 6, animal age must be between 6 and 12 months (180–364 days old).",
              });
              return false;
            }
          } else if (groupId === 7) {
            if (isNaN(ageDays) || ageDays < 365 || ageDays > 729) {
              showToast({
                type: "error",
                text1: "Validation Error",
                text2:
                  "For group 7, animal age must be between 12 and 24 months (365–729 days old).",
              });
              return false;
            }
          }
        }
      }

      // Health score validation
      if (section === "health" && editData.health) {
        const health = editData.health;

        if (health.bcs && health.bcs !== "") {
          const bcs = Number(health.bcs);
          if (isNaN(bcs) || bcs < 1 || bcs > 5) {
            showToast({
              type: "error",
              text1: "Validation Error",
              text2: "BCS must be between 1-5",
            });
            return false;
          }
        }

        if (health.dungScore && health.dungScore !== "") {
          const dungScore = Number(health.dungScore);
          if (isNaN(dungScore) || dungScore < 1 || dungScore > 5) {
            showToast({
              type: "error",
              text1: "Validation Error",
              text2: "Dung Score must be between 1-5",
            });
            return false;
          }
        }

        if (health.lameness && health.lameness !== "") {
          const lameness = Number(health.lameness);
          if (isNaN(lameness) || lameness < 1 || lameness > 5) {
            showToast({
              type: "error",
              text1: "Validation Error",
              text2: "Lameness Score must be between 1-5",
            });
            return false;
          }
        }
      }

      return true;
    } catch (error) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Invalid data format",
      });
      return false;
    }
  };

  const saveSection = async (section: Section) => {
    if (!userId || !groupId || !section) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Missing required information",
      });
      return;
    }

    if (!validateEditData(section)) {
      return;
    }

    if (saving) return;

    setSaving(true);

    try {
      // Always send complete data to prevent overwriting other sections
      const payload: NonMilkAnimalDetails = {
        breed: section === "basic" ? editData.breed : details.breed,
        bodyWeightKg:
          section === "basic" ? editData.bodyWeightKg : details.bodyWeightKg,
        dateOfBirth:
          section === "basic" ? editData.dateOfBirth : details.dateOfBirth,
        birthWeightKg:
          section === "basic" ? editData.birthWeightKg : details.birthWeightKg,
        pedigree: section === "pedigree" ? editData.pedigree : details.pedigree,
        health: section === "health" ? editData.health : details.health,
      };

      console.log("Saving section:", section, "with payload:", payload);

      // FIXED: Create optimistic data with proper structure like other screens
      const optimisticData = {
        id: animalNumber, // Use animalNumber as ID for updates
        animalNumber,
        groupId,
        userId,
        details: payload,
        // Include individual fields for display compatibility
        ...payload,
        // Add identifiers for deduplication
        _isPending: isOffline,
        _addedAt: new Date().toISOString(),
        _optimisticId: `${animalNumber}_${userId}_${groupId}_${Date.now()}`,
      };

      // Network payload structure
      const networkPayload = {
        animalNumber,
        userId,
        groupId,
        details: payload,
      };

      console.log("Using unified mutateWithQueue approach");

      // FIXED: Use unified mutateWithQueue approach like other screens
      await mutateWithQueue(
        "/animals/update-details",
        networkPayload,
        "PUT",
        optimisticData,
        animalListCacheKey ?? undefined, // Use the animals list cache key for consistency
      );

      // FIXED: Update detail cache consistently
      const detailCacheData = {
        animalNumber,
        groupId,
        userId,
        details: payload,
      };
      await saveToCache(animalDetailCacheKey, detailCacheData);

      console.log("Save operation completed successfully");

      if (!isMountedRef.current) return;

      setDetails(payload);
      setEditing(null);
      setShowDatePicker(false);
      setShowDewormPicker(false);

      showToast({
        type: "success",
        text1: "Success",
        text2: "Details updated successfully",
      });
    } catch (error: any) {
      console.error("Error saving details:", error);

      if (!isMountedRef.current) return;

      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        "Failed to save details. Please try again.";

      showToast({
        type: "error",
        text1: "Save Error",
        text2: errorMessage,
      });
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  };

  const SectionHeader = ({
    title,
    section,
  }: {
    title: string;
    section: Section;
  }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {editing !== section && (
        <TouchableOpacity
          onPress={() => startEdit(section)}
          disabled={saving || loading}
          style={[saving && { opacity: 0.5 }]}
        >
          <Text style={styles.editIcon}>✏️</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // Error boundary
  if (error && !loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setError(null);
            loadDetails();
          }}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading animal details...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Animal {animalNumber}</Text>

        {/* Offline Indicator */}
        {isOffline && (
          <View style={styles.offlineIndicator}>
            <Text style={styles.offlineText}>
              📱 Offline Mode - Changes will sync when online
            </Text>
          </View>
        )}
        {/* Move Group UI at top */}
        {groupId !== null && manualMoveOptions[groupId] && (
          <View style={{ marginBottom: 16 }}>
            <TouchableOpacity
              style={{
                backgroundColor: "#2563EB",
                padding: 12,
                borderRadius: 8,
                alignItems: "center",
              }}
              onPress={() => setShowMoveModal(true)}
              disabled={moveLoading}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                Move to Another Group
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {/* Move Modal */}
        {showMoveModal && groupId !== null && (
          <View
            style={{
              backgroundColor: "rgba(0,0,0,0.2)",
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              justifyContent: "center",
              alignItems: "center",
              zIndex: 10,
            }}
          >
            <View
              style={{
                backgroundColor: "#fff",
                borderRadius: 12,
                padding: 24,
                minWidth: 260,
              }}
            >
              <Text
                style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}
              >
                Select Group
              </Text>
              {manualMoveOptions[groupId]?.map((gid) => (
                <TouchableOpacity
                  key={gid}
                  style={{
                    padding: 12,
                    borderRadius: 6,
                    backgroundColor:
                      selectedMoveGroup === gid ? "#DBEAFE" : "#F3F4F6",
                    marginBottom: 8,
                  }}
                  onPress={() => setSelectedMoveGroup(gid)}
                  disabled={moveLoading}
                >
                  <Text style={{ fontWeight: "600", color: "#0F172A" }}>
                    Group {gid}
                  </Text>
                </TouchableOpacity>
              ))}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: 16,
                }}
              >
                <TouchableOpacity
                  style={{
                    backgroundColor: "#6B7280",
                    padding: 12,
                    borderRadius: 8,
                    flex: 1,
                    marginRight: 8,
                  }}
                  onPress={() => setShowMoveModal(false)}
                  disabled={moveLoading}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "700",
                      textAlign: "center",
                    }}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: "#10B981",
                    padding: 12,
                    borderRadius: 8,
                    flex: 1,
                  }}
                  onPress={handleMoveGroup}
                  disabled={!selectedMoveGroup || moveLoading}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "700",
                      textAlign: "center",
                    }}
                  >
                    {moveLoading ? "Moving..." : "Move"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        {/* ================= BASIC ================= */}
        <SectionHeader title="Basic Information" section="basic" />

        {editing !== "basic" ? (
          <>
            <Text style={styles.displayText}>
              Breed: {details.breed || "-"}
            </Text>
            <Text style={styles.displayText}>
              Age: {calculateAge(details.dateOfBirth)}
            </Text>
            <Text style={styles.displayText}>
              Birth Weight: {details.birthWeightKg || "-"} kg
            </Text>
            <Text style={styles.displayText}>
              Current Weight: {details.bodyWeightKg || "-"} kg
            </Text>
            <Text style={styles.displayText}>
              Date of Birth: {details.dateOfBirth || "-"}
            </Text>
          </>
        ) : (
          <>
            <View style={styles.pickerWrapper}>
              <Text style={styles.pickerLabel}>Breed</Text>
              <Picker
                selectedValue={editData.breed}
                onValueChange={(value) =>
                  setEditData({ ...editData, breed: value })
                }
                style={styles.picker}
                enabled={!saving}
              >
                <Picker.Item label="Select Breed" value="" />
                <Picker.Item label="HF" value="HF" />
                <Picker.Item label="Jersey" value="Jersey" />
                <Picker.Item label="Crossbred" value="Crossbred" />
                <Picker.Item label="Desi" value="Desi" />
                <Picker.Item
                  label="Buffalo (High Milk)"
                  value="Buffalo High Milk"
                />
                <Picker.Item
                  label="Buffalo (Low Milk)"
                  value="Buffalo Low Milk"
                />
              </Picker>
            </View>

            <InputField
              label="Birth Weight (kg)"
              placeholder="Enter birth weight in kg"
              keyboardType="decimal-pad"
              value={editData.birthWeightKg || ""}
              onChangeText={(v) =>
                setEditData({ ...editData, birthWeightKg: v })
              }
              editable={!saving}
            />

            <InputField
              label="Current Body Weight (kg)"
              placeholder="Enter current weight in kg"
              keyboardType="decimal-pad"
              value={editData.bodyWeightKg || ""}
              onChangeText={(v) =>
                setEditData({ ...editData, bodyWeightKg: v })
              }
              editable={!saving}
            />

            {/* DATE FIELD */}
            <TouchableOpacity
              onPress={() => {
                if (!saving) {
                  Keyboard.dismiss();
                  setShowDatePicker(true);
                }
              }}
              disabled={saving}
            >
              <InputField
                label="Date of Birth"
                placeholder="Tap to select date"
                value={editData.dateOfBirth || ""}
                onChangeText={() => {}}
                editable={false}
                pointerEvents="none"
              />
            </TouchableOpacity>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={cancelEdit}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={() => saveSection("basic")}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* ================= PEDIGREE ================= */}
        <SectionHeader title="Pedigree" section="pedigree" />

        {editing !== "pedigree" ? (
          <>
            <Text style={styles.displayText}>
              Dam No: {details?.pedigree?.damNo || "-"}
            </Text>
            <Text style={styles.displayText}>
              Bull Name: {details?.pedigree?.bullName || "-"}
            </Text>
            <Text style={styles.displayText}>
              Dam&apos;s Previous Yield:{" "}
              {details?.pedigree?.damPrevYieldKg || "-"} kg
            </Text>
          </>
        ) : (
          <>
            <InputField
              label="Dam No"
              placeholder="Enter dam number"
              value={editData.pedigree?.damNo || ""}
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  pedigree: { ...editData.pedigree, damNo: v },
                })
              }
              editable={!saving}
            />
            <InputField
              label="Bull Name"
              placeholder="Enter bull name"
              value={editData.pedigree?.bullName || ""}
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  pedigree: { ...editData.pedigree, bullName: v },
                })
              }
              editable={!saving}
            />
            <InputField
              label="Dam's Previous Yield (kg)"
              placeholder="Enter yield in kg"
              keyboardType="decimal-pad"
              value={editData.pedigree?.damPrevYieldKg || ""}
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  pedigree: { ...editData.pedigree, damPrevYieldKg: v },
                })
              }
              editable={!saving}
            />

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={cancelEdit}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={() => saveSection("pedigree")}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* ================= HEALTH ================= */}
        <SectionHeader title="Health Parameters" section="health" />

        {editing !== "health" ? (
          <>
            <Text style={styles.displayText}>
              BCS: {details?.health?.bcs || "-"}
            </Text>
            <Text style={styles.displayText}>
              Dung Score: {details?.health?.dungScore || "-"}
            </Text>
            <Text style={styles.displayText}>
              Lameness: {details?.health?.lameness || "-"}
            </Text>
            <Text style={styles.displayText}>
              Congenital Anomaly: {details?.health?.congenitalAnomaly || "-"}
            </Text>
            <Text style={styles.displayText}>
              Last Deworming Date: {details?.health?.lastDewormingDate || "-"}
            </Text>
            <Text style={styles.displayText}>
              Vaccination:{" "}
              {Array.isArray(details?.health?.vaccination)
                ? details.health.vaccination.join(", ")
                : details?.health?.vaccination || "-"}
            </Text>
            <Text style={styles.displayText}>
              Other Conditions: {details?.health?.otherConditions || "-"}
            </Text>
          </>
        ) : (
          <>
            <InputField
              label="BCS (1-5)"
              placeholder="Enter body condition score"
              keyboardType="number-pad"
              value={editData.health?.bcs || ""}
              onChangeText={(v) => {
                if (
                  v === "" ||
                  (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
                ) {
                  setEditData({
                    ...editData,
                    health: { ...editData.health, bcs: v },
                  });
                }
              }}
              editable={!saving}
            />

            <InputField
              label="Dung Score (1-5)"
              placeholder="Enter dung score"
              keyboardType="number-pad"
              value={editData.health?.dungScore || ""}
              onChangeText={(v) => {
                if (
                  v === "" ||
                  (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
                ) {
                  setEditData({
                    ...editData,
                    health: { ...editData.health, dungScore: v },
                  });
                }
              }}
              editable={!saving}
            />

            <InputField
              label="Lameness (1-5)"
              placeholder="Enter lameness score"
              keyboardType="number-pad"
              value={editData.health?.lameness || ""}
              onChangeText={(v) => {
                if (
                  v === "" ||
                  (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
                ) {
                  setEditData({
                    ...editData,
                    health: { ...editData.health, lameness: v },
                  });
                }
              }}
              editable={!saving}
            />

            <InputField
              label="Congenital Anomaly"
              placeholder="Enter anomaly"
              value={editData.health?.congenitalAnomaly || ""}
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  health: { ...editData.health, congenitalAnomaly: v },
                })
              }
              editable={!saving}
            />

            {/* DEWORMING DATE */}
            <TouchableOpacity
              onPress={() => {
                if (!saving) {
                  Keyboard.dismiss();
                  setShowDewormPicker(true);
                }
              }}
              disabled={saving}
            >
              <InputField
                label="Last Deworming Date"
                placeholder="Tap to select date"
                value={editData.health?.lastDewormingDate || ""}
                onChangeText={() => {}}
                editable={false}
                pointerEvents="none"
              />
            </TouchableOpacity>

            <InputField
              label="Vaccination"
              placeholder="Enter vaccination (comma separated)"
              value={
                Array.isArray(editData.health?.vaccination)
                  ? editData.health.vaccination.join(", ")
                  : editData.health?.vaccination || ""
              }
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  health: {
                    ...editData.health,
                    vaccination: v
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean),
                  },
                })
              }
              editable={!saving}
            />

            <InputField
              label="Other Conditions"
              placeholder="Enter other health conditions"
              value={editData.health?.otherConditions || ""}
              onChangeText={(v) =>
                setEditData({
                  ...editData,
                  health: { ...editData.health, otherConditions: v },
                })
              }
              multiline
              editable={!saving}
            />

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={cancelEdit}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={() => saveSection("health")}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>

      {/* DATE PICKER */}
      {showDatePicker && !saving && Platform.OS === "ios" && (
        <View style={styles.datePickerOverlay}>
          <View style={styles.datePickerBox}>
            <DateTimePicker
              value={tempDate}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) {
                  setTempDate(selectedDate);
                }
              }}
            />
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() => {
                setEditData({
                  ...editData,
                  dateOfBirth: tempDate.toISOString().split("T")[0],
                });
                setShowDatePicker(false);
              }}
            >
              <Text style={styles.saveText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {showDatePicker && !saving && Platform.OS === "android" && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDatePicker(false);
            if (event.type === "set" && selectedDate) {
              setEditData({
                ...editData,
                dateOfBirth: selectedDate.toISOString().split("T")[0],
              });
            }
          }}
        />
      )}

      {/* DEWORMING DATE PICKER */}
      {showDewormPicker && !saving && Platform.OS === "ios" && (
        <View style={styles.datePickerOverlay}>
          <View style={styles.datePickerBox}>
            <DateTimePicker
              value={tempDate}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) {
                  setTempDate(selectedDate);
                }
              }}
            />
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() => {
                setEditData({
                  ...editData,
                  health: {
                    ...editData.health,
                    lastDewormingDate: tempDate.toISOString().split("T")[0],
                  },
                });
                setShowDewormPicker(false);
              }}
            >
              <Text style={styles.saveText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {showDewormPicker && !saving && Platform.OS === "android" && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDewormPicker(false);
            if (event.type === "set" && selectedDate) {
              setEditData({
                ...editData,
                health: {
                  ...editData.health,
                  lastDewormingDate: selectedDate.toISOString().split("T")[0],
                },
              });
            }
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "#F3F4F6",
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 20,
    color: "#111827",
  },

  offlineIndicator: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: "center",
  },

  offlineText: {
    fontSize: 14,
    color: "#92400E",
    fontWeight: "500",
  },

  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },

  errorText: {
    fontSize: 16,
    color: "#ef4444",
    textAlign: "center",
    marginBottom: 20,
    paddingHorizontal: 20,
  },

  retryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },

  retryButtonText: {
    color: "#fff",
    fontWeight: "600",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    paddingBottom: 6,
    borderBottomWidth: 2,
    borderBottomColor: "#FBBF24",
    flex: 1,
    marginRight: 10,
  },

  editIcon: {
    fontSize: 18,
    padding: 5,
  },

  displayText: {
    fontSize: 16,
    color: "#374151",
    marginBottom: 8,
    paddingVertical: 4,
  },

  pickerWrapper: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    marginVertical: 10,
    overflow: "hidden",
  },

  pickerLabel: {
    fontSize: 16,
    fontWeight: "500",
    color: "#000",
    paddingHorizontal: 12,
    paddingTop: 8,
  },

  picker: {
    color: "#111827",
    backgroundColor: "#fff",
  },

  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 10,
  },

  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 14,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },

  cancelBtn: {
    backgroundColor: "#6b7280",
    padding: 14,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },

  saveText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
  },

  cancelText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
  },

  datePickerOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    padding: 10,
  },

  datePickerBox: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
  },
});
