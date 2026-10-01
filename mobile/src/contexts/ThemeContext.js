import React, {
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
    lightTheme,
    darkTheme,
} from '../themes/themes';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        carregarTema();
    }, []);

    async function carregarTema() {
        try {
            const temaSalvo = await AsyncStorage.getItem('@crownly:theme');

            if (temaSalvo !== null) {
                setIsDark(temaSalvo === 'dark');
            }
        } catch (error) {
            console.log('Erro ao carregar tema:', error);
        }
    }

    async function toggleTheme() {
        try {
            const novoTema = !isDark;

            setIsDark(novoTema);

            await AsyncStorage.setItem(
                '@crownly:theme',
                novoTema ? 'dark' : 'light'
            );
        } catch (error) {
            console.log('Erro ao salvar tema:', error);
        }
    }

    const theme = isDark ? darkTheme : lightTheme;

    return (
        <ThemeContext.Provider
            value={{
                theme,
                isDark,
                toggleTheme,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
}

export function useAppTheme() {
    return useContext(ThemeContext);
}