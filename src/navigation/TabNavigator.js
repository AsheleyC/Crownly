import React from 'react';

import {
    createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';

import {
    MaterialCommunityIcons,
} from '@expo/vector-icons';

import {
    useTheme,
} from 'react-native-paper';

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
                    height: 75,
                    backgroundColor: theme.colors.navbar,
                    borderTopColor: theme.colors.outline,
                    paddingTop: 8,
                    paddingBottom: 8,
                },

                tabBarActiveTintColor:
                    theme.colors.primary,

                tabBarInactiveTintColor:
                    theme.colors.textSecondary,

                tabBarIcon: ({
                    color,
                    size,
                    focused,
                }) => {
                    let iconName;

                    if (route.name === 'Inicio') {
                        iconName = focused
                            ? 'home'
                            : 'home-outline';
                    }

                    if (route.name === 'Biblioteca') {
                        iconName = focused
                            ? 'bookshelf'
                            : 'bookshelf';
                    }

                    if (route.name === 'Ler') {
                        iconName = 'crown';
                    }

                    if (route.name === 'Insights') {
                        iconName = focused
                            ? 'chart-bar'
                            : 'chart-bar';
                    }

                    if (route.name === 'Perfil') {
                        iconName = focused
                            ? 'account'
                            : 'account-outline';
                    }

                    return (
                        <MaterialCommunityIcons
                            name={iconName}
                            size={
                                route.name === 'Ler'
                                    ? 36
                                    : 27
                            }
                            color={
                                route.name === 'Ler'
                                    ? theme.colors.secondary
                                    : color
                            }
                        />
                    );
                },
            })}
        >
            <Tab.Screen
                name="Inicio"
                component={HomeScreen}
            />

            <Tab.Screen
                name="Biblioteca"
                component={BibliotecaScreen}
            />

            <Tab.Screen
                name="Ler"
                component={LeituraScreen}
            />

            <Tab.Screen
                name="Insights"
                component={InsightsScreen}
            />

            <Tab.Screen
                name="Perfil"
                component={PerfilScreen}
            />
        </Tab.Navigator>
    );
}