import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';

export const lightTheme = {
    ...MD3LightTheme,

    dark: false,

    colors: {
        ...MD3LightTheme.colors,

        primary: '#A98BCC',
        onPrimary: '#FFFFFF',

        secondary: '#D7B95E',
        onSecondary: '#352D17',

        background: '#FBF8FF',
        surface: '#FFFFFF',
        surfaceVariant: '#F1EAF6',

        text: '#29252D',
        textSecondary: '#756E7B',

        outline: '#D9CFDF',

        navbar: '#F4EDF8',
    },
};

export const darkTheme = {
    ...MD3DarkTheme,

    dark: true,

    colors: {
        ...MD3DarkTheme.colors,

        primary: '#C5A7E8',
        onPrimary: '#2B2035',

        secondary: '#D9BD68',
        onSecondary: '#302812',

        background: '#121016',
        surface: '#1E1A24',
        surfaceVariant: '#29232F',

        text: '#F4EFF8',
        textSecondary: '#BEB5C5',

        outline: '#4D4454',

        navbar: '#1A161E',
    },
};