import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TabNavigator from './TabNavigator';
import AdicionarLivroScreen from '../screens/livros/AdicionarLivroScreen';
import ArrumarEstanteScreen from '../screens/ArrumarEstanteScreen';
import DetalhesLivroScreen from '../screens/DetalhesLivroScreen';
import TodosLivrosScreen from '../screens/TodosLivrosScreen';
import ConfiguracoesScreen from '../screens/ConfiguracoesScreen';
import ConfiguracoesContaScreen from '../screens/ConfiguracoesContaScreen';
import AparenciaScreen from '../screens/AparenciaScreen';
import PreferenciasLeituraScreen from '../screens/PreferenciasLeituraScreen';
import CalendarioLeituraScreen from '../screens/CalendarioLeituraScreen';
import SessaoLeituraScreen from '../screens/SessaoLeituraScreen';
import HistoricoSessoesScreen from '../screens/HistoricoSessoesScreen';
import ConquistasScreen from '../screens/ConquistasScreen';
import CadernoLeituraScreen from '../screens/CadernoLeituraScreen';
import CadernoLivroScreen from '../screens/CadernoLivroScreen';

const Stack = createNativeStackNavigator();

export default function MainNavigator() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Tabs" component={TabNavigator} />
            <Stack.Screen name="AdicionarLivro" component={AdicionarLivroScreen} />
            <Stack.Screen name="ArrumarEstante" component={ArrumarEstanteScreen} />
            <Stack.Screen name="DetalhesLivro" component={DetalhesLivroScreen} />
            <Stack.Screen name="TodosLivros" component={TodosLivrosScreen} />
            <Stack.Screen name="Configuracoes" component={ConfiguracoesScreen} />
            <Stack.Screen name="ConfiguracoesConta" component={ConfiguracoesContaScreen} />
            <Stack.Screen name="Aparencia" component={AparenciaScreen} />
            <Stack.Screen name="PreferenciasLeitura" component={PreferenciasLeituraScreen} />
            <Stack.Screen name="CalendarioLeitura" component={CalendarioLeituraScreen} />
            <Stack.Screen name="SessaoLeitura" component={SessaoLeituraScreen} />
            <Stack.Screen name="HistoricoSessoes" component={HistoricoSessoesScreen} />
            <Stack.Screen name="Conquistas" component={ConquistasScreen} />
            <Stack.Screen name="CadernoLeitura" component={CadernoLeituraScreen} />
            <Stack.Screen name="CadernoLivro" component={CadernoLivroScreen} />
        </Stack.Navigator>
    );
}