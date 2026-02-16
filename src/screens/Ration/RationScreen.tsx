import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { API } from "../../api/api";
import InputField from "../../components/InputField";

export default function RationScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();

  const { groupId, groupName, date: initialDate, userId } = route.params;
  const [date, setDate] = useState(initialDate || new Date().toISOString());
  const [editVisible, setEditVisible] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState(false);
  const [animalCount, setAnimalCount] = useState(0);
  const [rationPercentage, setRationPercentage] = useState(50);
  const [plannedTmrQty, setPlannedTmrQty] = useState(0);
  const [rationGroupId, setRationGroupId] = useState<number | null>(null);

  const [ingredients, setIngredients] = useState<any[]>([]);
  const [rationIngredients, setRationIngredients] = useState<any[]>([]);
  const [selectedIngredient, setSelectedIngredient] = useState<any>(null);
  const [selectedIngredients, setSelectedIngredients] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  const [kgPerAnimal, setKgPerAnimal] = useState("");
  const [mixTime, setMixTime] = useState("0");
  const [loading, setLoading] = useState(false);
  const [ingredientsLoading, setIngredientsLoading] = useState(false);
  const [isAddingIngredients, setIsAddingIngredients] = useState(false);
  const getIngredientId = (ing: any) =>
    ing?._id || ing?.id || ing?.ingredientId;

  const offeredTmrQty =
    Number(plannedTmrQty) * (Number(rationPercentage) / 100);
  const safeOfferedTmrQty = isNaN(offeredTmrQty) ? 0 : offeredTmrQty;

  // Update date to current datetime whenever rationPercentage changes
  useEffect(() => {
    setDate(new Date().toISOString());
  }, [rationPercentage]);

  useEffect(() => {
    nav.setOptions({ title: groupName });
    loadAnimalCount();
    loadIngredientStore();
    loadLatestRation();
  }, [groupName, nav, groupId, userId]);

  // useEffect(() => {
  //   if (!rationGroupId) return;
  //   loadRationIngredients();
  // }, [rationGroupId]);
  useEffect(() => {
    if (rationGroupId) {
      loadRationIngredients();
    }
  }, [rationGroupId]);

  const loadCachedIngredients = async () => {
    if (!rationGroupId) return;

    const cached = await getFromCache(`RATION_INGREDIENTS_${rationGroupId}`);

    if (cached && Array.isArray(cached.data)) {
      setRationIngredients(cached.data);
    }
  };

  const animalCountKey = `animal_count_${groupId}_${userId}`;
  type AnimalCountCache = { data: { count: number } };
  const loadAnimalCount = async () => {
    // Always show cache first if available
    const cached = (await getFromCache(
      animalCountKey,
    )) as AnimalCountCache | null;
    if (cached && cached.data && typeof cached.data.count === "number") {
      setAnimalCount(cached.data.count);
    }
    // Fetch from API in background
    try {
      const res = await API.get(`/animals/count/${groupId}/${userId}`);
      const count = res.data?.count ?? 0;
      setAnimalCount(count);
      await saveToCache(animalCountKey, { data: { count } });
    } catch {}
  };

  const rationGroupKey = `ration_group_${groupId}_${userId}`;
  type RationGroupCache = {
    data: {
      id: number;
      rationPercentage: number;
      plannedTmrQty: number;
      [key: string]: any;
    };
  };
  const loadLatestRation = async () => {
    // Always show cache first if available
    const cached = (await getFromCache(
      rationGroupKey,
    )) as RationGroupCache | null;
    if (cached && cached.data) {
      setRationGroupId(cached.data.id);
      setRationPercentage(cached.data.rationPercentage);
      setPlannedTmrQty(cached.data.plannedTmrQty);
    }
    // Fetch from API in background
    try {
      const res = await API.get(`/ration/group/latest/${groupId}/${userId}`);
      if (res.data) {
        setRationGroupId(res.data.id);
        setRationPercentage(res.data.rationPercentage);
        setPlannedTmrQty(res.data.plannedTmrQty);
        await saveToCache(rationGroupKey, { data: res.data });
      }
    } catch {}
  };

  const ingredientsKey = `ingredients_${userId}`;
  const loadIngredientStore = async () => {
    // Always show cache first if available
    const cached = await getFromCache(ingredientsKey);
    if (cached && Array.isArray(cached.data)) {
      setIngredients(cached.data);
    }
    // Fetch from API in background
    try {
      const res = await API.get(`/ingredients?userId=${userId}`);
      setIngredients(res.data);
      await saveToCache(ingredientsKey, { data: res.data });
    } catch {}
  };

  const rationIngredientsKey = rationGroupId
    ? `ration_ingredients_${rationGroupId}_${userId}`
    : undefined;
  const loadRationIngredients = async () => {
    if (!rationGroupId) return;
    setIngredientsLoading(true);

    // Always show cache first if available
    if (rationIngredientsKey) {
      const cached = await getFromCache(rationIngredientsKey);
      if (cached && Array.isArray(cached.data)) {
        setRationIngredients(cached.data);
      }
    }
    // Fetch from API in background
    try {
      const res = await API.get(
        `/ration/group/${rationGroupId}/${userId}/ingredients`,
      );
      setRationIngredients(res.data);
      if (rationIngredientsKey) {
        await saveToCache(rationIngredientsKey, { data: res.data });
      }
    } catch {}
    setIngredientsLoading(false);
  };
  const saveIngredient = async () => {
    if (!rationGroupId) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Please save the group first",
      });
      return;
    }

    if (!kgPerAnimal || Number(kgPerAnimal) <= 0) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Please enter a valid kg per animal",
      });
      return;
    }

    // Defensive: Ensure ingredientId is present
    const ingredientId =
      selectedIngredient?.ingredientId ?? selectedIngredient?.ingredient?.id;
    if (!ingredientId) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Ingredient data is missing or invalid.",
      });
      return;
    }

    const dmPer =
      Number(kgPerAnimal) *
      ((selectedIngredient?.ingredient?.details?.dryMatter ?? 0) / 100);

    const totalQuantity =
      Number(kgPerAnimal) *
      Number(animalCount) *
      (Number(rationPercentage) / 100);

    const payload = {
      rationGroupId: rationGroupId,
      ingredientId: ingredientId,
      qtyPerAnimal: Number(kgPerAnimal),
      animalCount: Number(animalCount),
      totalQty: totalQuantity,
      dmPercent: dmPer,
      mixTimeMinutes: Number(mixTime),
      createdBy: Number(userId),
    };

    try {
      // Always create a new entry for ingredient section details
      await API.post("/ration/ingredient", payload);
      showToast({
        type: "success",
        text1: "Success",
        text2: "Ingredient added successfully",
      });

      // Reset and close modal
      setEditingIngredient(false);
      setSelectedIngredient(null);
      setKgPerAnimal("");
      setMixTime("0");

      // Reload ingredients
      loadRationIngredients();
    } catch (error) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to save ingredient",
      });
      console.error("Save ingredient error:", error, payload);
    }
  };
  const saveGroup = async () => {
    try {
      setLoading(true);

      const payload = {
        groupId,
        userId,
        date: date || new Date().toISOString(),
        animalCount,
        rationPercentage,
        plannedTmrQty,
        offeredTmrQty,
      };

      // let res;

      // if (rationGroupId) {
      // ✅ UPDATE existing feedsection
      // res = await API.put(`/ration/group/${rationGroupId}`, payload);
      // } else {
      //   // ✅ CREATE new feedsection
      const res = await API.post("/ration/group", payload);
      // }

      setRationGroupId(res.data.id);

      showToast({
        type: "success",
        text1: "Success",
        text2: "Feedsection saved",
      });
    } catch {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to save feedsection",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleIngredient = (ingredient: any) => {
    setSelectedIngredients((prevSelected) => {
      const isSelected = prevSelected.some((sel) => sel.id === ingredient.id);
      if (isSelected) {
        return prevSelected.filter((sel) => sel.id !== ingredient.id);
      } else {
        return [...prevSelected, ingredient];
      }
    });
  };

  const handleAddSelectedIngredients = async () => {
    if (!rationGroupId || selectedIngredients.length === 0) return;

    setIsAddingIngredients(true);

    try {
      const cacheKey = `RATION_INGREDIENTS_${rationGroupId}`;
      let cached = (await getFromCache(cacheKey))?.data as any[] | undefined;
      if (!Array.isArray(cached)) {
        cached = [];
      }
      const newItems = selectedIngredients.map((ingredient) => ({
        localId: Date.now() + Math.random(),
        rationGroupId,
        ingredientId: getIngredientId(ingredient),
        ingredient,
        qtyPerAnimal: 0,
        animalCount,
        totalQty: 0,
        dmPercent: (ingredient.details?.dryMatter || 0) / 100,
        mixTimeMinutes: 0,
        createdBy: userId,
        pendingSync: true,
      }));

      const updated = [...cached, ...newItems];

      // ✅ SAVE LOCALLY FIRST
      await saveToCache(cacheKey, { data: updated });
      setRationIngredients((prev) => {
        const map = new Map();

        // keep existing UI state first
        prev.forEach((item) => {
          const key = item.ingredientId || item.ingredient?.id;
          map.set(key, item);
        });

        // add new items
        newItems.forEach((item) => {
          const key = item.ingredientId || item.ingredient?.id;
          map.set(key, item);
        });

        const merged = Array.from(map.values());

        // keep cache in sync
        saveToCache(cacheKey, { data: merged });

        return merged;
      });

      //setRationIngredients(updated);
      setSelectedIngredients([]);
      setModalVisible(false);

      // ✅ TRY SYNC (NON-BLOCKING)
      try {
        await Promise.all(
          newItems.map((item) =>
            API.post("/ration/ingredient", item).then(() => {
              item.pendingSync = false;
            }),
          ),
        );

        await saveToCache(cacheKey, { data: updated });
      } catch {}

      showToast({
        type: "success",
        text1: "Ingredients added",
        text2: "Will sync if offline",
      });
    } catch (e) {
      showToast({
        type: "error",
        text1: "Failed to add ingredients",
      });
    } finally {
      setIsAddingIngredients(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Feed Section</Text>
      </View>
      {/* TABLE HEADER */}
      <View style={styles.tableHeader}>
        <Text style={[styles.cell, styles.nameCol]}>Name</Text>
        <Text style={styles.cell}>No</Text>
        <Text style={styles.cell}>%</Text>
        <Text style={styles.cell}>Kg</Text>
      </View>
      {/* TABLE ROW */}
      <View style={styles.tableRow}>
        <Text style={[styles.cell, styles.nameCol]}>{groupName}</Text>
        <Text style={styles.cell}>{isNaN(animalCount) ? 0 : animalCount}</Text>
        <Text style={styles.cell}>
          {isNaN(rationPercentage) ? 0 : rationPercentage}
        </Text>
        <Text style={styles.cell}>
          {rationIngredients && rationIngredients.length > 0
            ? rationIngredients
                .reduce((total, rationIng) => {
                  const totalValue =
                    (rationIng.qtyPerAnimal || 0) *
                    animalCount *
                    (rationPercentage / 100);
                  return total + totalValue;
                }, 0)
                .toFixed(2)
            : "0.00"}
        </Text>
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => setEditVisible(true)}
        >
          <Text style={styles.editIcon}>✏️</Text>
        </TouchableOpacity>
      </View>
      {/* EDIT MODAL */}
      <Modal
        transparent
        animationType="slide"
        visible={editVisible}
        onRequestClose={() => setEditVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setEditVisible(false)}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Edit Feed Section</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>No of animals</Text>
              <Text style={styles.infoValue}>{animalCount}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Kg</Text>
              <Text style={styles.infoValue}>{offeredTmrQty.toFixed(0)}</Text>
            </View>

            {/* RATION SIZE CONTROLS */}
            <View style={styles.rationRow}>
              <TouchableOpacity
                style={styles.minusBtn}
                onPress={() => {
                  setRationPercentage((p) => {
                    const newVal = Math.max(p - 1, 0);
                    setDate(new Date().toISOString());
                    return newVal;
                  });
                }}
              >
                <Text style={styles.rationBtnText}>−</Text>
              </TouchableOpacity>

              <View style={styles.rationCenter}>
                <Text style={styles.rationLabel}>Ration size</Text>
                <Text style={styles.rationValue}>{rationPercentage} %</Text>
              </View>

              <TouchableOpacity
                style={styles.plusBtn}
                onPress={() => {
                  setRationPercentage((p) => {
                    const newVal = Math.min(p + 1, 100);
                    setDate(new Date().toISOString());
                    return newVal;
                  });
                }}
              >
                <Text style={styles.rationBtnText}>+</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.saveBtnModal}
              onPress={() => {
                saveGroup();
                setEditVisible(false);
              }}
            >
              <Text style={styles.saveText}>Save</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.historyBtn}
              onPress={() => {
                setEditVisible(false);
                nav.navigate("RationHistoryScreen", { rationGroupId, userId });
              }}
            >
              <Text style={styles.historyText}>History</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* INGREDIENT SECTION */}
      <View style={styles.ingHeader}>
        <Text style={styles.ingTitle}>Ingredients</Text>
        <TouchableOpacity
          style={styles.addIngBtn}
          onPress={() => {
            // Check if ration group is saved before allowing ingredient addition
            if (!rationGroupId) {
              showToast({
                type: "info",
                text1: "Notice",
                text2: "Please save the group first before adding ingredients",
              });
              return;
            }
            setSelectedIngredients([]);
            setModalVisible(true);
          }}
        >
          <Text style={styles.addIngText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* INGREDIENT TABLE HEADER */}
      <View style={styles.ingTableHeader}>
        <Text style={[styles.ingCell, styles.ingNameCol]}>Name</Text>
        <Text style={styles.ingCell}>Kg</Text>
        <Text style={styles.ingCell}>Total</Text>
        <View style={styles.ingEditCol} />
      </View>

      {/* INGREDIENT ROWS - Only show selected or previously added ingredients */}
      {ingredientsLoading ? (
        <View style={{ padding: 20, alignItems: "center" }}>
          <Text>Loading ingredients...</Text>
        </View>
      ) : rationIngredients && rationIngredients.length > 0 ? (
        rationIngredients.map((rationIng) => {
          const ingredient = rationIng.ingredient;
          const totalValue =
            (rationIng.qtyPerAnimal || 0) *
            animalCount *
            (rationPercentage / 100);
          return (
            <View
              key={rationIng.id || rationIng.ingredientId}
              style={styles.ingRow}
            >
              <Text style={[styles.ingCell, styles.ingNameCol]}>
                {ingredient?.name || "Unknown"}
              </Text>
              <Text style={styles.ingCell}>
                {Number(rationIng.qtyPerAnimal ?? 0).toFixed(2)}
              </Text>
              <Text style={styles.ingCell}>{totalValue.toFixed(2)}</Text>
              <TouchableOpacity
                style={styles.ingEditBtn}
                onPress={() => {
                  // Defensive check for ingredient data
                  if (
                    !rationIng ||
                    !rationIng.ingredient ||
                    typeof rationIng.ingredient.name !== "string"
                  ) {
                    showToast({
                      type: "error",
                      text1: "Error",
                      text2: "Ingredient data is missing or invalid.",
                    });
                    return;
                  }
                  setEditingIngredient(true);
                  setSelectedIngredient(rationIng);
                  setKgPerAnimal(String(rationIng.qtyPerAnimal || 0));
                  setMixTime(String(rationIng.mixTimeMinutes || 0));
                }}
              >
                <Text style={styles.editIcon}>✏️</Text>
              </TouchableOpacity>
            </View>
          );
        })
      ) : (
        <View style={styles.emptyStateRow}>
          <Text style={styles.emptyStateText}>
            No ingredients added yet.{" "}
            {rationGroupId
              ? "Click + to add ingredients."
              : "Please save the group first."}
          </Text>
        </View>
      )}

      {/* ADD INGREDIENT MODAL - Select multiple ingredients */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.ingredientSelectModal}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => {
                setModalVisible(false);
                setSelectedIngredients([]);
              }}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Select Ingredients</Text>

            {/* INGREDIENT LIST - Multiple Selection */}
            <ScrollView style={styles.ingredientListContainer}>
              {ingredients.length > 0 ? (
                [...ingredients]
                  .sort((a, b) =>
                    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
                  )
                  .map((ingredient) => {
                    const isSelected = selectedIngredients.some(
                      (sel) => sel.id === ingredient.id,
                    );
                    // Check if already added to ration
                    const alreadyAdded = rationIngredients.some(
                      (ri) =>
                        ri.ingredientId === ingredient.id ||
                        ri.ingredient?.id === ingredient.id,
                    );

                    return (
                      <TouchableOpacity
                        key={ingredient.id}
                        style={[
                          styles.ingredientItem,
                          isSelected && styles.ingredientItemSelected,
                          alreadyAdded && styles.ingredientItemDisabled,
                        ]}
                        disabled={alreadyAdded}
                        onPress={() => {
                          if (!alreadyAdded) {
                            handleToggleIngredient(ingredient);
                          }
                        }}
                      >
                        <View style={styles.ingredientItemContent}>
                          <Text
                            style={[
                              styles.ingredientName,
                              alreadyAdded && styles.ingredientNameDisabled,
                            ]}
                          >
                            {ingredient.name.charAt(0).toUpperCase() +
                              ingredient.name.slice(1)}
                            {alreadyAdded && " (Added)"}
                          </Text>
                          <Text
                            style={[
                              styles.ingredientStock,
                              alreadyAdded && styles.ingredientStockDisabled,
                            ]}
                          >
                            Stock: {(ingredient.currentStock || 0).toFixed(2)}{" "}
                            kg
                          </Text>
                        </View>
                        {isSelected && <Text style={styles.checkmark}>✓</Text>}
                      </TouchableOpacity>
                    );
                  })
              ) : (
                <Text style={styles.noIngredientsText}>
                  No ingredients available
                </Text>
              )}
            </ScrollView>

            {/* SELECTED COUNT */}
            <View style={styles.selectedCountRow}>
              <Text style={styles.selectedCountText}>
                {selectedIngredients.length} ingredient
                {selectedIngredients.length !== 1 ? "s" : ""} selected
              </Text>
            </View>

            {/* ADD BUTTON */}
            <TouchableOpacity
              style={[
                styles.addBtn,
                (selectedIngredients.length === 0 || isAddingIngredients) && {
                  opacity: 0.5,
                },
              ]}
              disabled={selectedIngredients.length === 0 || isAddingIngredients}
              onPress={handleAddSelectedIngredients}
            >
              <Text style={styles.addBtnText}>
                {isAddingIngredients ? "Adding..." : "Add Selected"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* EDIT INGREDIENT MODAL - Fixed keyboard avoiding behavior */}

      <Modal visible={editingIngredient} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "android" ? "padding" : "padding"}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View
              style={{
                width: "85%",
                maxHeight: 500,
                backgroundColor: "#E5E7EB",
                borderRadius: 8,
                padding: 16,
                justifyContent: "space-between",
              }}
            >
              <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => {
                    setEditingIngredient(false);
                    setSelectedIngredient(null);
                    setKgPerAnimal("");
                    setMixTime("0");
                  }}
                >
                  <Text style={styles.closeText}>✕</Text>
                </TouchableOpacity>

                <Text style={styles.modalTitle}>Edit Ingredient</Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Ingredient</Text>
                  <Text style={styles.infoValue}>
                    {selectedIngredient?.ingredient?.name || "Unknown"}
                  </Text>
                </View>

                <InputField
                  label="Kg per animal"
                  value={kgPerAnimal}
                  onChangeText={setKgPerAnimal}
                  keyboardType="decimal-pad"
                  placeholder="Enter kg per animal"
                />

                <InputField
                  label="Mix time (minutes)"
                  value={mixTime}
                  onChangeText={setMixTime}
                  keyboardType="number-pad"
                  placeholder="Enter mix time"
                />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Dry Matter (Kg)</Text>
                  <Text style={styles.infoValue}>
                    {(
                      Number(kgPerAnimal || 0) *
                      ((selectedIngredient?.ingredient?.details?.dryMatter ??
                        0) /
                        100)
                    ).toFixed(2)}
                  </Text>
                </View>
              </ScrollView>
              {/* Fixed footer for Save and Delete buttons */}
              <View style={styles.editIngredientFooter}>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    styles.fullWidthBtn,
                    !kgPerAnimal && { opacity: 0.5 },
                  ]}
                  disabled={!kgPerAnimal}
                  onPress={saveIngredient}
                >
                  <Text style={styles.saveText}>Save Changes</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    styles.fullWidthBtn,
                    { backgroundColor: "#EF4444", marginTop: 12 },
                  ]}
                  onPress={async () => {
                    try {
                      if (!selectedIngredient?.id || !userId) {
                        showToast({
                          type: "error",
                          text1: "Error",
                          text2: "Missing required parameters",
                        });
                        return;
                      }
                      await API.delete(
                        `/ration/ration-ingredients/${selectedIngredient.id}?userId=${userId}`,
                      );
                      await loadRationIngredients();
                      setEditingIngredient(false);
                      setSelectedIngredient(null);
                      setKgPerAnimal("");
                      setMixTime("0");
                      showToast({
                        type: "success",
                        text1: "Deleted",
                        text2: "Ingredient deleted successfully",
                      });
                    } catch (error) {
                      console.error("Delete ration ingredient error:", error);
                      const status = (error as any)?.response?.status;
                      if (status === 400) {
                        showToast({
                          type: "error",
                          text1: "Error",
                          text2:
                            "Invalid request - check ingredient ID and user ID",
                        });
                      } else if (status === 404) {
                        showToast({
                          type: "error",
                          text1: "Error",
                          text2: "Ingredient not found or unauthorized",
                        });
                      } else {
                        showToast({
                          type: "error",
                          text1: "Error",
                          text2: "Failed to delete ingredient",
                        });
                      }
                    }
                  }}
                >
                  <Text style={[styles.saveText, { color: "#fff" }]}>
                    Delete Ingredient
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* PREPARE TMR BUTTON */}
      <TouchableOpacity
        style={[styles.nextBtn, !rationGroupId && { opacity: 0.5 }]}
        disabled={!rationGroupId}
        onPress={() => {
          nav.navigate("PrepareTmrScreen", { rationGroupId, userId, groupId });
          console.log("Navigating to PrepareTmrScreen with:", {
            rationGroupId,
            userId,
            groupId,
          });
        }}
      >
        <Text style={styles.nextText}>Prepare TMR</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#F3F4F6" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    paddingVertical: 6,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  tableRow: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    elevation: 2,
  },
  cell: {
    flex: 1,
    textAlign: "center",
    fontWeight: "600",
    color: "#111827",
  },
  nameCol: {
    flex: 2,
    textAlign: "left",
    paddingLeft: 8,
  },
  editHeader: {
    width: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsIcon: {
    fontSize: 14,
  },
  editBtn: {
    width: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  editIcon: {
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: "85%",
    backgroundColor: "#E5E7EB",
    borderRadius: 8,
    padding: 16,
  },
  modalCardIng: {
    width: "85%",
    maxHeight: 500, // or any value you prefer
    backgroundColor: "#E5E7EB",
    borderRadius: 8,
    padding: 16,
  },
  fullWidthBtn: {
    width: "100%",
    marginLeft: 0,
    marginRight: 0,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
    color: "#111827",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  infoLabel: {
    fontWeight: "600",
    color: "#111827",
  },
  infoValue: {
    fontWeight: "700",
    color: "#111827",
  },
  rationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: 12,
  },
  minusBtn: {
    backgroundColor: "#DC2626",
    width: 40,
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  plusBtn: {
    backgroundColor: "#16A34A",
    width: 40,
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  rationBtnText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "800",
  },
  rationCenter: {
    alignItems: "center",
  },
  rationLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#111827",
  },
  rationValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  saveBtnModal: {
    backgroundColor: "#6B7280",
    padding: 12,
    borderRadius: 6,
    marginTop: 8,
  },
  saveText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
  },
  historyBtn: {
    backgroundColor: "#6B7280",
    padding: 12,
    borderRadius: 6,
    marginTop: 6,
  },
  editIngredientFooter: {
    marginTop: 10,
    paddingBottom: 10,
    backgroundColor: "transparent",
  },
  historyText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
  },
  closeBtn: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 12,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  ingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 6,
    color: "#111827",
  },
  ingTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  addIngBtn: {
    backgroundColor: "#16A34A",
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  addIngText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
  ingTableHeader: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    paddingVertical: 6,
    color: "#111827",
  },
  ingRow: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: "#D1D5DB",
  },
  ingCell: {
    flex: 1,
    textAlign: "center",
    fontWeight: "600",
    color: "#111827",
  },
  ingNameCol: {
    flex: 2,
    textAlign: "left",
    paddingLeft: 8,
    color: "#111827",
  },
  ingEditCol: {
    width: 32,
  },
  ingEditBtn: {
    width: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 10,
  },
  nextBtn: {
    backgroundColor: "#374151",
    padding: 12,
    borderRadius: 6,
    marginTop: 6,
  },
  nextText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "800",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginTop: 10,
    marginBottom: 5,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    marginBottom: 10,
  },
  ingredientSelectModal: {
    width: "90%",
    maxHeight: "80%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    justifyContent: "space-between",
  },
  ingredientListContainer: {
    maxHeight: 400,
    marginVertical: 12,
  },
  ingredientItem: {
    flexDirection: "row",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ingredientItemSelected: {
    backgroundColor: "#DBEAFE",
    borderLeftWidth: 4,
    borderLeftColor: "#2563EB",
  },
  ingredientItemContent: {
    flex: 1,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  ingredientStock: {
    fontSize: 12,
    color: "#6B7280",
  },
  checkmark: {
    fontSize: 18,
    color: "#2563EB",
    fontWeight: "700",
    marginLeft: 12,
  },
  noIngredientsText: {
    padding: 20,
    textAlign: "center",
    color: "#6B7280",
    fontStyle: "italic",
  },
  addBtn: {
    backgroundColor: "#10B981",
    padding: 14,
    borderRadius: 8,
    marginTop: 12,
  },
  addBtnText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },
  selectedCountRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginBottom: 12,
  },
  selectedCountText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    textAlign: "center",
  },
  ingredientItemDisabled: {
    opacity: 0.5,
    backgroundColor: "#F3F4F6",
  },
  ingredientNameDisabled: {
    color: "#9CA3AF",
  },
  ingredientStockDisabled: {
    color: "#D1D5DB",
  },
  emptyStateRow: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderBottomWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
  },
  emptyStateText: {
    color: "#6B7280",
    fontSize: 14,
    fontStyle: "italic",
    textAlign: "center",
  },
});
