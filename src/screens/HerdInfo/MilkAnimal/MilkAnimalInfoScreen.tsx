import { useIsOffline } from "@/src/hooks/useIsOffline";
import { getFromCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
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
import { mutateWithQueue } from "../../../api/dataService";
import InputField from "../../../components/InputField";

export default function AnimalDetailsScreen() {
  const [animalNumber, setAnimalNumber] = useState("");
  const [breed, setBreed] = useState<string | null>(null);
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [lactationNo, setLactationNo] = useState("");
  const [dateOfCalving, setDateOfCalving] = useState("");
  const [milkYield, setMilkYield] = useState("");

  const [damNo, setDamNo] = useState("");
  const [bullName, setBullName] = useState("");
  const [damPrevYield, setDamPrevYield] = useState("");

  const [bcs, setBcs] = useState("");
  const [dungScore, setDungScore] = useState("");
  const [lameness, setLameness] = useState("");
  const [teatScore, setTeatScore] = useState("");
  const [vaccination, setVaccination] = useState("");
  const [otherConditions, setOtherConditions] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(new Date());
  const [saving, setSaving] = useState(false);

  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const isOffline = useIsOffline();

  const { userId, animalId } = route.params;
  const groupId = route?.params?.groupId;

  // FIXED: Use consistent cache keys with AnimalNumbersScreen
  const animalListCacheKey = `animals_${userId}_${groupId}`;

  console.log("milk animal screen params:", { routeParams: route.params });
  console.log("offline status:", isOffline);

  useEffect(() => {
    nav.setOptions({ title: "Animal Details" });
  }, [nav]);

  if (!groupId) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  const resetForm = () => {
    setAnimalNumber("");
    setBreed("");
    setAge("");
    setWeight("");
    setLactationNo("");
    setDateOfCalving("");
    setMilkYield("");

    setDamNo("");
    setBullName("");
    setDamPrevYield("");

    setBcs("");
    setDungScore("");
    setLameness("");
    setTeatScore("");
    setVaccination("");
    setOtherConditions("");

    setTempDate(new Date());
  };

  const validateForm = async (): Promise<boolean> => {
    if (!animalNumber.trim()) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Animal number is required",
      });
      return false;
    }

    // Check for duplicate animal number in cache
    const cached = await getFromCache(animalListCacheKey);
    let existingAnimals: any[] = [];
    if (cached && Array.isArray(cached.data)) {
      existingAnimals = cached.data;
    } else if (cached && Array.isArray(cached)) {
      existingAnimals = cached;
    }

    const duplicate = existingAnimals.find(
      (a) =>
        String(a.animalNumber).trim() === animalNumber.trim() &&
        (!animalId || String(a.id) !== String(animalId)), // Allow edit of same animal
    );

    if (duplicate) {
      showToast({
        type: "error",
        text1: "Duplicate Entry",
        text2: "This animal number already exists.",
      });
      return false;
    }

    // Validate health scores
    if (bcs && (Number(bcs) < 1 || Number(bcs) > 5 || isNaN(Number(bcs)))) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "BCS must be between 1-5",
      });
      return false;
    }

    if (
      dungScore &&
      (Number(dungScore) < 1 ||
        Number(dungScore) > 5 ||
        isNaN(Number(dungScore)))
    ) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Dung Score must be between 1-5",
      });
      return false;
    }

    if (
      lameness &&
      (Number(lameness) < 1 || Number(lameness) > 5 || isNaN(Number(lameness)))
    ) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Lameness Score must be between 1-5",
      });
      return false;
    }

    if (
      teatScore &&
      (Number(teatScore) < 1 ||
        Number(teatScore) > 4 ||
        isNaN(Number(teatScore)))
    ) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Teat Score must be between 1-4",
      });
      return false;
    }

    return true;
  };

  const save = async () => {
    if (!(await validateForm())) {
      return;
    }

    if (saving) return; // Prevent double saves

    setSaving(true);

    try {
      const payload = {
        breed,
        ageMonths: age,
        bodyWeightKg: weight,
        lactationNo,
        dateOfCalving,
        milkYield7DayAvg: milkYield,
        pedigree: {
          damNo,
          bullName,
          damPrevYieldKg: damPrevYield,
        },
        health: {
          bcs,
          dungScore,
          lameness,
          teatScore,
          vaccination: vaccination
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
          otherConditions,
        },
      };

      // Network request with proper payload structure
      const networkPayload = {
        animalNumber,
        groupId,
        userId,
        details: payload,
      };

      console.log("Sending to network:", networkPayload);

      // ENHANCED: Create optimistic data with unique identifier for deduplication
      const optimisticAnimal = {
        id: animalId || `temp_${Date.now()}`,
        animalNumber,
        groupId,
        userId,
        details: payload, // <-- always include details as a nested object
        // Add status to indicate it's pending sync (for offline mode)
        _isPending: isOffline,
        _addedAt: new Date().toISOString(),
        _optimisticId: `${animalNumber}_${userId}_${groupId}_${Date.now()}`,
      };

      console.log(
        "Using unified mutateWithQueue approach with optimistic data:",
        optimisticAnimal,
      );

      // UNIFIED: Always use mutateWithQueue for consistent behavior
      const result = await mutateWithQueue(
        animalId ? `/animals/${animalId}` : "/animals",
        networkPayload,
        animalId ? "PUT" : "POST",
        optimisticAnimal, // Provide optimistic data for immediate UI feedback and deduplication
        animalListCacheKey, // Always provide cache key for proper list management
      );

      console.log("Save operation completed:", result);

      showToast({
        type: "success",
        text1: "Success",
        text2: animalId
          ? "Animal details updated successfully"
          : "Animal details saved successfully",
      });

      resetForm();
      Keyboard.dismiss();
      nav.goBack();
    } catch (error: any) {
      console.error("Save error:", error);

      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        "Failed to save animal details";

      showToast({
        type: "error",
        text1: "Error",
        text2: errorMessage,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Add Animal Details</Text>

        {/* Offline Indicator */}
        {isOffline && (
          <View style={styles.offlineIndicator}>
            <Text style={styles.offlineText}>
              📱 Offline Mode - Data will sync when online
            </Text>
          </View>
        )}

        {/* ================= ANIMAL NUMBER ================= */}
        <InputField
          label="Animal Number *"
          placeholder="Enter animal number (e.g. 101)"
          value={animalNumber}
          onChangeText={setAnimalNumber}
          keyboardType="number-pad"
          editable={!saving}
        />

        {/* ================= BASIC INFO ================= */}
        <Text style={styles.sectionTitle}>Basic Information</Text>

        <View style={styles.pickerWrapper}>
          <Text style={styles.pickerLabel}>Breed</Text>
          <Picker
            selectedValue={breed}
            onValueChange={(value) => setBreed(value)}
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
            <Picker.Item label="Buffalo (Low Milk)" value="Buffalo Low Milk" />
          </Picker>
        </View>

        <InputField
          label="Age (Months)"
          placeholder="Enter age in months (e.g. 60)"
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
          editable={!saving}
        />

        <InputField
          label="Body Weight (kg)"
          placeholder="Enter weight in kg (e.g. 500)"
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          editable={!saving}
        />

        <InputField
          label="Lactation No"
          placeholder="Enter lactation number (e.g. 3)"
          value={lactationNo}
          onChangeText={setLactationNo}
          keyboardType="number-pad"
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
            label="Date of Calving"
            placeholder="Tap to select date"
            value={dateOfCalving}
            onChangeText={() => {}}
            editable={false}
            pointerEvents="none"
          />
        </TouchableOpacity>

        <InputField
          label="Milk Yield (7 Day Avg) kg"
          placeholder="Enter milk yield in kg (e.g. 30)"
          value={milkYield}
          onChangeText={setMilkYield}
          keyboardType="decimal-pad"
          editable={!saving}
        />

        {/* ================= PEDIGREE ================= */}
        <Text style={styles.sectionTitle}>Pedigree</Text>

        <InputField
          label="Dam Name / No"
          placeholder="Enter dam number (e.g. 23)"
          value={damNo}
          onChangeText={setDamNo}
          editable={!saving}
        />

        <InputField
          label="Bull Name"
          placeholder="Enter bull name (e.g. Striker)"
          value={bullName}
          onChangeText={setBullName}
          editable={!saving}
        />

        <InputField
          label="Dam's Previous Lactation Yield (kg)"
          placeholder="Enter yield in kg (e.g. 10000)"
          value={damPrevYield}
          onChangeText={setDamPrevYield}
          keyboardType="decimal-pad"
          editable={!saving}
        />

        {/* ================= HEALTH PARAMETERS ================= */}
        <Text style={styles.sectionTitle}>Health Parameters</Text>

        <InputField
          label="Body Condition Score (1-5)"
          placeholder="Enter BCS (e.g. 3)"
          value={bcs}
          onChangeText={(v) => {
            if (
              v === "" ||
              (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
            ) {
              setBcs(v);
            }
          }}
          keyboardType="number-pad"
          editable={!saving}
        />

        <InputField
          label="Dung Score (1-5)"
          placeholder="Enter dung score (e.g. 3)"
          value={dungScore}
          onChangeText={(v) => {
            if (
              v === "" ||
              (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
            ) {
              setDungScore(v);
            }
          }}
          keyboardType="number-pad"
          editable={!saving}
        />

        <InputField
          label="Lameness Score (1-5)"
          placeholder="Enter lameness score (e.g. 1)"
          value={lameness}
          onChangeText={(v) => {
            if (
              v === "" ||
              (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 5)
            ) {
              setLameness(v);
            }
          }}
          keyboardType="number-pad"
          editable={!saving}
        />

        <InputField
          label="Teat Score (1-4)"
          placeholder="Enter teat score (e.g. 2)"
          value={teatScore}
          onChangeText={(v) => {
            if (
              v === "" ||
              (!isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 4)
            ) {
              setTeatScore(v);
            }
          }}
          keyboardType="number-pad"
          editable={!saving}
        />

        <InputField
          label="Vaccination Done (comma separated)"
          placeholder="Enter vaccines (e.g. FMD, HS)"
          value={vaccination}
          onChangeText={setVaccination}
          editable={!saving}
        />

        <InputField
          label="Other Conditions"
          placeholder="Enter other health conditions (e.g. None)"
          value={otherConditions}
          onChangeText={setOtherConditions}
          multiline
          editable={!saving}
        />

        {/* ================= SAVE ================= */}
        <TouchableOpacity
          onPress={save}
          style={[styles.saveBtn, saving && styles.disabled]}
          disabled={saving}
        >
          {saving ? (
            <View style={styles.savingContainer}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.savingText}>
                {isOffline ? "Saving offline..." : "Saving..."}
              </Text>
            </View>
          ) : (
            <Text style={styles.saveBtnText}>
              {isOffline ? "Save Offline" : "Save"}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Date Picker for iOS */}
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
              style={styles.doneBtn}
              onPress={() => {
                const formatted = tempDate.toISOString().split("T")[0];
                setDateOfCalving(formatted);
                setShowDatePicker(false);
              }}
            >
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Date Picker for Android */}
      {showDatePicker && !saving && Platform.OS === "android" && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDatePicker(false);
            if (event.type === "set" && selectedDate) {
              const formatted = selectedDate.toISOString().split("T")[0];
              setDateOfCalving(formatted);
            }
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#F3F4F6",
  },

  centerContent: {
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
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

  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 14,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 20,
    marginHorizontal: 0,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },

  disabled: {
    opacity: 0.6,
  },

  saveBtnText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },

  savingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  savingText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 24,
    marginBottom: 12,
    paddingBottom: 6,
    borderBottomWidth: 2,
    borderBottomColor: "#FBBF24",
  },

  doneBtn: {
    backgroundColor: "#2563EB",
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },

  doneText: {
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
