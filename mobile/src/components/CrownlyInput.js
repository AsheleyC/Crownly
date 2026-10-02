import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

export default function CrownlyInput({
    label,
    value,
    onChangeText,
    placeholder,
    icon,
    keyboardType = 'default',
    secureTextEntry = false,
    multiline = false,
    numberOfLines = 1,
    autoCapitalize = 'sentences',
    maxLength,
    autoCorrect = true,
    onSubmitEditing,
    returnKeyType,
    style
}) {
    const theme = useTheme();
    const [focused, setFocused] = useState(false);
    const [mostrarSenha, setMostrarSenha] = useState(false);

    useEffect(() => {
        if (!secureTextEntry) setMostrarSenha(false);
    }, [secureTextEntry]);

    const senhaOculta = secureTextEntry && !mostrarSenha;

    return (
        <View style={[styles.wrapper, style]}>
            {label && (
                <Text style={[styles.label, { color: focused ? theme.colors.primary : theme.colors.textSecondary }]}>
                    {label}
                </Text>
            )}

            <View
                style={[
                    styles.inputContainer,
                    multiline && styles.multilineContainer,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: focused ? theme.colors.primary : theme.colors.outline
                    }
                ]}
            >
                {icon && (
                    <Ionicons
                        name={icon}
                        size={21}
                        color={focused ? theme.colors.primary : theme.colors.textSecondary}
                        style={multiline ? styles.multilineIcon : styles.icon}
                    />
                )}

                <TextInput
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={theme.colors.textSecondary}
                    keyboardType={keyboardType}
                    secureTextEntry={senhaOculta}
                    multiline={multiline}
                    numberOfLines={numberOfLines}
                    autoCapitalize={autoCapitalize}
                    autoCorrect={autoCorrect}
                    maxLength={maxLength}
                    selectionColor={theme.colors.primary}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onSubmitEditing={onSubmitEditing}
                    returnKeyType={returnKeyType}
                    textAlignVertical={multiline ? 'top' : 'center'}
                    style={[
                        styles.input,
                        multiline && styles.multilineInput,
                        { color: theme.colors.text }
                    ]}
                />

                {secureTextEntry && (
                    <Pressable onPress={() => setMostrarSenha(!mostrarSenha)} hitSlop={10}>
                        <Ionicons
                            name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                            size={22}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        marginTop: 16
    },

    label: {
        fontSize: 13,
        fontWeight: '600',
        marginLeft: 5,
        marginBottom: 7
    },

    inputContainer: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderRadius: 18,
        paddingHorizontal: 16
    },

    multilineContainer: {
        minHeight: 125,
        alignItems: 'flex-start',
        paddingTop: 16
    },

    icon: {
        marginRight: 11
    },

    multilineIcon: {
        marginRight: 11,
        marginTop: 3
    },

    input: {
        flex: 1,
        fontSize: 16,
        paddingVertical: 0
    },

    multilineInput: {
        minHeight: 90,
        paddingTop: 0
    }
});