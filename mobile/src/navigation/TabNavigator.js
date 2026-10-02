import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from 'react-native-paper';

import HomeScreen from '../screens/HomeScreen';
import BibliotecaScreen from '../screens/BibliotecaScreen';
import LeituraScreen from '../screens/LeituraScreen';
import InsightsScreen from '../screens/InsightsScreen';
import PerfilScreen from '../screens/PerfilScreen';

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
    const theme = useTheme();

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarShowLabel: false,
                tabBarStyle: {
                    height: 72,
                    backgroundColor: theme.colors.navbar,
                    borderTopWidth: 0,
                    elevation: 12
                },
                tabBarIcon: ({ focused, color }) => {
                    let icon = 'home-outline';
                    let size = 27;

                    if (route.name === 'Home') icon = focused ? 'home' : 'home-outline';
                    if (route.name === 'Biblioteca') icon = focused ? 'bookshelf' : 'bookshelf';
                    if (route.name === 'Ler') {
                        icon = 'crown-outline';
                        size = 35;
                    }
                    if (route.name === 'Insights') icon = focused ? 'chart-box' : 'chart-box-outline';
                    if (route.name === 'Perfil') icon = focused ? 'account' : 'account-outline';

                    return (
                        <MaterialCommunityIcons
                            name={icon}
                            size={size}
                            color={route.name === 'Ler' ? theme.colors.secondary : color}
                        />
                    );
                },
                tabBarActiveTintColor: theme.colors.primary,
                tabBarInactiveTintColor: theme.colors.textSecondary
            })}
        >
            <Tab.Screen name="Home" component={HomeScreen} />
            <Tab.Screen name="Biblioteca" component={BibliotecaScreen} />
            <Tab.Screen name="Ler" component={LeituraScreen} />
            <Tab.Screen name="Insights" component={InsightsScreen} />
            <Tab.Screen name="Perfil" component={PerfilScreen} />
        </Tab.Navigator>
    );
}