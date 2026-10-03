import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from 'react-native-paper';

function urlValida(url) {
    if (!url || typeof url !== 'string') {
        return false;
    }

    const valor = url.trim();

    if (
        !valor.startsWith('https://') &&
        !valor.startsWith('http://')
    ) {
        return false;
    }

    if (
        valor.includes(
            'covers.openlibrary.org/b/title/'
        )
    ) {
        return false;
    }

    return true;
}

function normalizarFontes(uri) {
    const valores = Array.isArray(uri)
        ? uri
        : uri
            ? [uri]
            : [];

    return Array.from(
        new Set(
            valores
                .filter(urlValida)
                .map(url => url.trim())
        )
    );
}

export default function BookCover({ uri, style, iconSize = 30 }) {
    const theme = useTheme();

    const fontes = useMemo(() => {
        return normalizarFontes(
            uri
        );
    }, [uri]);

    const [indice, setIndice] = useState(0);
    const [falhou, setFalhou] = useState(false);

    useEffect(() => {
        setIndice(0);
        setFalhou(false);
    }, [uri]);

    const fonteAtual =
        fontes[indice] ||
        null;

    function tratarErro() {
        const proximoIndice =
            indice + 1;

        if (
            proximoIndice <
            fontes.length
        ) {
            setIndice(
                proximoIndice
            );

            return;
        }

        setFalhou(true);
    }

    if (
        !fonteAtual ||
        falhou
    ) {
        return (
            <View
                style={[
                    styles.container,
                    styles.placeholder,
                    {
                        backgroundColor: theme.colors.surfaceVariant
                    },
                    style
                ]}
            >
                <Ionicons
                    name="book-outline"
                    size={iconSize}
                    color={theme.colors.textSecondary}
                />
            </View>
        );
    }

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.surfaceVariant
                },
                style
            ]}
        >
            <Image
                key={fonteAtual}
                source={{
                    uri: fonteAtual
                }}
                style={styles.image}
                resizeMode="cover"
                fadeDuration={120}
                onError={tratarErro}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        overflow: 'hidden'
    },

    image: {
        width: '100%',
        height: '100%'
    },

    placeholder: {
        alignItems: 'center',
        justifyContent: 'center'
    }
});
