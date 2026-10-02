import React, {
    useEffect,
    useMemo,
    useState
} from 'react';

import {
    Image,
    View
} from 'react-native';

import { Text, useTheme } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

export default function BookCover({
    uri,
    isbn,
    titulo,
    style,
    iconSize = 30
}) {
    const theme = useTheme();

    const [indice, setIndice] = useState(0);

    const candidatos = useMemo(() => {
        const urls = [];

        if (uri) {
            let url = uri.replace(
                'http://',
                'https://'
            );

            if (
                url.includes(
                    'covers.openlibrary.org'
                ) &&
                !url.includes('default=false')
            ) {
                url += url.includes('?')
                    ? '&default=false'
                    : '?default=false';
            }

            urls.push(url);
        }

        const isbnLimpo = String(
            isbn || ''
        ).replace(/[^0-9Xx]/g, '');

        if (
            isbnLimpo.length === 10 ||
            isbnLimpo.length === 13
        ) {
            urls.push(
                `https://covers.openlibrary.org/b/isbn/${isbnLimpo}-L.jpg?default=false`
            );
        }

        return [...new Set(urls)];
    }, [uri, isbn]);

    useEffect(() => {
        setIndice(0);
    }, [uri, isbn]);

    if (indice >= candidatos.length) {
        return (
            <View
                style={[
                    style,
                    {
                        backgroundColor:
                            theme.colors.surfaceVariant,
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 8
                    }
                ]}
            >
                <Ionicons
                    name="book-outline"
                    size={iconSize}
                    color={theme.colors.textSecondary}
                />

                {!!titulo && (
                    <Text
                        numberOfLines={4}
                        style={{
                            color: theme.colors.textSecondary,
                            textAlign: 'center',
                            fontSize: 10,
                            marginTop: 7
                        }}
                    >
                        {titulo}
                    </Text>
                )}
            </View>
        );
    }

    return (
        <Image
            source={{
                uri: candidatos[indice]
            }}
            style={style}
            resizeMode="cover"
            onError={() =>
                setIndice(atual => atual + 1)
            }
        />
    );
}