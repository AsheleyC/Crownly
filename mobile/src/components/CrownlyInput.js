import React, { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

const CrownlyInput = forwardRef(function CrownlyInput({
    label,
    icon,
    password = false,
    secureTextEntry = false,
    value,
    onChangeText,
    placeholder,
    multiline = false,
    numberOfLines,
    style,
    inputStyle,
    onFocus,
    onBlur,
    ...props
}, ref) {
    const theme = useTheme();

    const [focado, setFocado] = useState(false);
    const [mostrarSenha, setMostrarSenha] = useState(false);

    const esconderTexto = password
        ? !mostrarSenha
        : secureTextEntry;

    return (
        <View style={[styles.wrapper, style]}>
            {!!label && (
                <Text
                    style={[
                        styles.label,
                        {
                            color: focado
                                ? theme.colors.primary
                                : theme.colors.textSecondary
                        }
                    ]}
                >
                    {label}
                </Text>
            )}

            <View
                style={[
                    styles.container,
                    multiline && styles.multilineContainer,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: focado
                            ? theme.colors.primary
                            : theme.colors.outline
                    }
                ]}
            >
                {!!icon && (
                    <Ionicons
                        name={icon}
                        size={21}
                        color={
                            focado
                                ? theme.colors.primary
                                : theme.colors.textSecondary
                        }
                        style={[
                            styles.leftIcon,
                            multiline && styles.multilineIcon
                        ]}
                    />
                )}

                <TextInput
                    ref={ref}
                    {...props}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={theme.colors.textSecondary}
                    secureTextEntry={esconderTexto}
                    multiline={multiline}
                    numberOfLines={numberOfLines}
                    textAlignVertical={multiline ? 'top' : 'center'}
                    selectionColor={theme.colors.primary}
                    onFocus={event => {
                        setFocado(true);

                        if (onFocus) {
                            onFocus(event);
                        }
                    }}
                    onBlur={event => {
                        setFocado(false);

                        if (onBlur) {
                            onBlur(event);
                        }
                    }}
                    style={[
                        styles.input,
                        {
                            color: theme.colors.text
                        },
                        multiline && styles.multilineInput,
                        password && styles.passwordInput,
                        inputStyle
                    ]}
                />

                {password && (
                    <Pressable
                        onPress={() =>
                            setMostrarSenha(valor => !valor)
                        }
                        hitSlop={10}
                        style={styles.eyeButton}
                    >
                        <Ionicons
                            name={
                                mostrarSenha
                                    ? 'eye-off-outline'
                                    : 'eye-outline'
                            }
                            size={21}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>
                )}
            </View>
        </View>
    );
});

export default CrownlyInput;

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
        marginBottom: 14
    },

    label: {
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 7,
        marginBottom: 7
    },

    container: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderRadius: 18,
        paddingHorizontal: 15
    },

    multilineContainer: {
        minHeight: 135,
        alignItems: 'flex-start'
    },

    leftIcon: {
        marginRight: 11
    },

    multilineIcon: {
        marginTop: 17
    },

    input: {
        flex: 1,
        minHeight: 52,
        paddingVertical: 0,
        fontSize: 15
    },

    multilineInput: {
        minHeight: 125,
        paddingTop: 16,
        paddingBottom: 16
    },

    passwordInput: {
        paddingRight: 8
    },

    eyeButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 5
    }
});