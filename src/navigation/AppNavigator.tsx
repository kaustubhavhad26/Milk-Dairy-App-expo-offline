import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import AppHeader from "./AppHeader";

import LoginScreen from "../screens/Auth/LoginScreen";
import ContactScreen from "../screens/Contact/ContactScreen";
import DashboardScreen from "../screens/Dashboard/DashboardScreen";
import Display from "../screens/Display/DisplayScreen";
import LeftoverGroup from "../screens/Group/LeftoverGroup";
import MilkingGroup from "../screens/Group/MilkingGroup";
import RationGroup from "../screens/Group/RationGroup";
import AnimalNumbersScreen from "../screens/HerdInfo/AnimalNumbersScreen";
import HerdInfoScreen from "../screens/HerdInfo/HerdInfoScreen";
import MilkAnimalInfoScreen from "../screens/HerdInfo/MilkAnimal/MilkAnimalInfoScreen";
import MilkingHerdScreen from "../screens/HerdInfo/MilkAnimal/MilkingHerd";
import UpdateMilkAnimalInfo from "../screens/HerdInfo/MilkAnimal/UpdateMilkAnimalInfo";
import NonMilkAnimalInfoScreen from "../screens/HerdInfo/NonMilkAnimal/NonMilkAnimalInfoScreen";
import NonMilkingHerdScreen from "../screens/HerdInfo/NonMilkAnimal/NonMilkingHerd";
import UpdateNonMilkAnimalInfo from "../screens/HerdInfo/NonMilkAnimal/UpdateNonMilkAnimalInfo";
import AddIngredientScreen from "../screens/Ingredients/AddIngredientScreen";
import EditIngredientScreen from "../screens/Ingredients/EditIngredientScreen";
import InventoryScreen from "../screens/Ingredients/InventoryScreen";
import LeftoverScreen from "../screens/Leftover/LeftoverScreen";
import MilkingAnimalNumber from "../screens/MilkProduction/MilkingAnimalNumber";
import MilkProductionScreen from "../screens/MilkProduction/MilkProductionScreen";
import ProductionShiftScreen from "../screens/MilkProduction/ProductionShift";
import ProfileScreen from "../screens/Profile/ProfileScreen";
import MixAccuracyScreen from "../screens/Ration/MixAccuracyScreen";
import PrepareTmrScreen from "../screens/Ration/PrepareTmrScreen";
import RationHistoryScreen from "../screens/Ration/RationHistoryScreen";
import RationScreen from "../screens/Ration/RationScreen";
import CowWise from "../screens/Reports/CowWise";
import DailyFeedEfficiency from "../screens/Reports/DailyFeedEfficiency ";
import HeatStressReportScreen from "../screens/Reports/HeatStressReportScreen";
import DryMatterIntake from "../screens/Reports/DryMatterIntake";
import GroupWise from "../screens/Reports/GroupWise";
import MilkYield from "../screens/Reports/MilkYield";
import MixAccuracyReport from "../screens/Reports/MixAccuracyReport";
import PrintHerdInfo from "../screens/Reports/PrintHerdInfo";
import Reports from "../screens/Reports/ReportsScreen";
import ServiceScreen from "../screens/Service/ServiceScreen";
import TestReportsScreen from "../screens/TestReports/TestReportsScreen";
import WelcomeScreen from "../screens/Welcome/WelcomeScreen";
import BottomStacks from "./BottomTabs";

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      screenOptions={() => ({
        header: ({ options }) => <AppHeader title={options.title || ""} />,
        unmountOnBlur: true,
      })}
    >
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MainStacks"
        component={BottomStacks}
        options={{ title: "Ellite" }}
      />
      <Stack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: "Ellite" }}
      />
      <Stack.Screen name="LoginScreen" component={LoginScreen} />

      <Stack.Screen
        name="ProfileScreen"
        component={ProfileScreen}
        options={{ title: "Profile Details" }}
      />
      <Stack.Screen
        name="services"
        component={ServiceScreen}
        options={{ title: "Services" }}
      />
      <Stack.Screen
        name="TestReports"
        component={TestReportsScreen}
        options={{ title: "Test Reports" }}
      />
      <Stack.Screen
        name="ContactScreen"
        component={ContactScreen}
        options={{ title: "Contact Us" }}
      />
      {/* Dashboard Menu Pages */}
      <Stack.Screen
        name="Herd Information"
        component={HerdInfoScreen}
        options={{ title: "Herd Information" }}
      />
      <Stack.Screen
        name="MilkingHerd"
        component={MilkingHerdScreen}
        options={{ title: "Milking Group" }}
      />
      <Stack.Screen
        name="NonMilkingHerd"
        component={NonMilkingHerdScreen}
        options={{ title: "Non-Milking Group" }}
      />
      <Stack.Screen name="AnimalNumbers" component={AnimalNumbersScreen} />
      <Stack.Screen name="MilkAnimalInfo" component={MilkAnimalInfoScreen} />
      <Stack.Screen
        name="NonMilkAnimalInfo"
        component={NonMilkAnimalInfoScreen}
      />
      <Stack.Screen
        name="UpdateMilkAnimalInfo"
        component={UpdateMilkAnimalInfo}
      />
      <Stack.Screen
        name="UpdateNonMilkAnimalInfo"
        component={UpdateNonMilkAnimalInfo}
      />
      <Stack.Screen name="ProductionShift" component={ProductionShiftScreen} />

      <Stack.Screen
        name="Inventory"
        component={InventoryScreen}
        options={{ title: "Ingredient Store" }}
      />
      <Stack.Screen name="AddIngredient" component={AddIngredientScreen} />
      <Stack.Screen name="EditIngredient" component={EditIngredientScreen} />
      <Stack.Screen
        name="Reports"
        component={Reports}
        options={{ title: "Reports" }}
      />
      <Stack.Screen
        name="DailyFeedEfficiency"
        component={DailyFeedEfficiency}
        options={{ title: "Daily Feed Efficiency Report" }}
      />
      <Stack.Screen
        name="DryMatterIntake"
        component={DryMatterIntake}
        options={{ title: "Dry Matter Intake Report" }}
      />
      <Stack.Screen
        name="MilkYield"
        component={MilkYield}
        options={{ title: "Milk Yield Report" }}
      />
      <Stack.Screen
        name="CowWise"
        component={CowWise}
        options={{ title: "Milking Cow wise Report" }}
      />
      <Stack.Screen
        name="GroupWise"
        component={GroupWise}
        options={{ title: "Milking Group wise Report" }}
      />
      <Stack.Screen
        name="MixAccuracyReport"
        component={MixAccuracyReport}
        options={{ title: "Mix Accuracy Report" }}
      />
      <Stack.Screen
        name="PrintHerdInfo"
        component={PrintHerdInfo}
        options={{ title: "Herd Information Report" }}
      />
      <Stack.Screen
        name="Display"
        component={Display}
        options={{ title: "Display" }}
      />
      <Stack.Screen
        name="LeftoverGroup"
        component={LeftoverGroup}
        options={{ title: "Leftover" }}
      />
      <Stack.Screen name="Leftover" component={LeftoverScreen} />
      <Stack.Screen
        name="RationGroup"
        component={RationGroup}
        options={{ title: "Ration" }}
      />
      <Stack.Screen name="Ration" component={RationScreen} />
      <Stack.Screen
        name="MixAccuracyScreen"
        component={MixAccuracyScreen}
        options={{ title: "Mix Accuracy" }}
      />
 <Stack.Screen
        name="HeatStressReport"
        component={HeatStressReportScreen}
        options={{ title: "Heat Stress Indicator Report" }}
      />
      <Stack.Screen name="PrepareTmrScreen" component={PrepareTmrScreen} />
      <Stack.Screen
        name="MilkingGroup"
        component={MilkingGroup}
        options={{ title: "Milk Production Shifts" }}
      />
      <Stack.Screen
        name="MilkingAnimalNumber"
        component={MilkingAnimalNumber}
        options={{ title: "Select Animal" }}
      />
      <Stack.Screen name="MilkProduction" component={MilkProductionScreen} />
      <Stack.Screen
        name="RationHistoryScreen"
        component={RationHistoryScreen}
        options={{ title: "Ration History" }}
      />
    </Stack.Navigator>
  );
}
