import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import DashboardScreen from "../screens/Dashboard/DashboardScreen";
import ContactScreen from "../screens/Contact/ContactScreen";
import ServiceScreen from "../screens/Service/ServiceScreen";
import TestReportsScreen from "../screens/TestReports/TestReportsScreen";
import CustomTabBar from "../components/CustomTabBar";

const Tab = createBottomTabNavigator();

export default function BottomTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{ title: "Dashboard" }}
      />
      <Tab.Screen
        name="Service"
        component={ServiceScreen}
        options={{ title: "Service" }}
      />
      <Tab.Screen
        name="Test Reports"
        component={TestReportsScreen}
        options={{ title: "Test Reports" }}
      />
      <Tab.Screen
        name="Contact"
        component={ContactScreen}
        options={{ title: "Contact" }}
      />
    </Tab.Navigator>
  );
}
