import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import TabNavigator from './TabNavigator';
import AdicionarLivroScreen from '../screens/livros/AdicionarLivroScreen';
import ArrumarEstanteScreen from '../screens/ArrumarEstanteScreen';

const Stack = createNativeStackNavigator();

export default function MainNavigator() {
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false
            }}
        >
            <Stack.Screen name="Tabs" component={TabNavigator} />
            <Stack.Screen name="AdicionarLivro" component={AdicionarLivroScreen} />
            <Stack.Screen name="ArrumarEstante" component={ArrumarEstanteScreen} />
        </Stack.Navigator>
    );
}