import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { mutateWithQueue } from "../../api/dataService";
import InputField from "../../components/InputField";

export function EditableRow({
  label,
  value: initialValue,
  isEditing,
  onEdit,
  onChangeText,
  onSave,
  placeholder,
  keyboardType = "default",
  multiline = false,
  maxLength,
  cacheKey,
  endpoint,
  field,
  userId,
}: {
  label: string;
  value?: string;
  isEditing: boolean;
  onEdit: () => void;
  onChangeText: (v: string) => void;
  onSave: () => void;
  placeholder?: string;
  keyboardType?: any;
  multiline?: boolean;
  maxLength?: number;
  cacheKey: string;
  endpoint: string;
  field: string;
  userId: string | number;
}) {
  // Fetch profile data with cache (if needed)
  const { data: cachedProfile, refetch } = useDataWithCache<any>(endpoint, {
    cacheKey,
    autoFetch: false,
  });

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Optimistic cache update
      const updatedProfile = {
        ...(cachedProfile || {}),
        [field]: initialValue,
      };
      await saveToCache(cacheKey, { data: updatedProfile });

      // Offline-safe mutation
      await mutateWithQueue(
        endpoint,
        { [field]: initialValue, userId },
        "PUT",
        updatedProfile,
        cacheKey,
      );

      showToast({
        type: "success",
        text1: "Success",
        text2: `${label} updated successfully`,
      });
      refetch();
      onSave();
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: `Failed to update ${label}`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>
        {label}
      </Text>

      {!isEditing ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 16, color: "#111827" }}>
            {initialValue || "—"}
          </Text>

          <TouchableOpacity onPress={onEdit}>
            <Text style={{ fontSize: 18 }}>✏️</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <InputField
            value={initialValue || ""}
            onChangeText={onChangeText}
            placeholder={placeholder}
            keyboardType={keyboardType}
            multiline={multiline}
            maxLength={maxLength}
          />

          <TouchableOpacity
            onPress={handleSave}
            style={{
              backgroundColor: "#2563EB",
              padding: 10,
              borderRadius: 10,
              marginTop: 10,
              alignItems: "center",
              opacity: saving ? 0.6 : 1,
            }}
            disabled={saving}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>
              {saving ? "Saving..." : "Save"}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
