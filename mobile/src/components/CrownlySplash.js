import React, {
    useCallback,
    useEffect,
    useRef
} from 'react';
import {
    StyleSheet,
    View
} from 'react-native';
import LottieView from 'lottie-react-native';

const FUNDO_SPLASH = '#D8C4E1';

export default function CrownlySplash({
    onFinish
}) {
    const animacaoRef = useRef(null);
    const finalizadaRef = useRef(false);
    const onFinishRef = useRef(onFinish);

    onFinishRef.current = onFinish;

    const finalizar = useCallback(() => {
        if (finalizadaRef.current) {
            return;
        }

        finalizadaRef.current = true;
        onFinishRef.current?.();
    }, []);

    useEffect(() => {
        finalizadaRef.current = false;

        const animacao = animacaoRef.current;

        if (animacao) {
            animacao.reset();
            animacao.play();
        }

        return () => {
            animacao?.reset();
        };
    }, []);

    return (
        <View style={styles.container}>
            <LottieView
                ref={animacaoRef}
                source={require('../../assets/animations/crownly-splash-corrigido.json')}
                autoPlay={false}
                loop={false}
                speed={1}
                resizeMode="contain"
                renderMode="SOFTWARE"
                onAnimationFinish={cancelada => {
                    if (!cancelada) {
                        finalizar();
                    }
                }}
                style={styles.animacao}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: FUNDO_SPLASH,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
    },
    animacao: {
        width: '100%',
        height: '100%'
    }
});