import React, { useRef, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView } from 'expo-camera';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';

export default function ScannerIsbnCamera({ onClose, onScan }) {
    const [cameraPronta, setCameraPronta] = useState(false);
    const [cameraErro, setCameraErro] = useState('');
    const [lanterna, setLanterna] = useState(false);
    const [tentativa, setTentativa] = useState(0);

    const processando = useRef(false);

    function codigoDetectado(resultado) {
        if (processando.current) return;

        const codigo = String(resultado?.data || '').replace(/\D/g, '');

        if (
            codigo.length !== 13 ||
            (!codigo.startsWith('978') && !codigo.startsWith('979'))
        ) {
            return;
        }

        processando.current = true;
        onScan({ data: codigo });
    }

    function reiniciarCamera() {
        processando.current = false;
        setCameraPronta(false);
        setCameraErro('');
        setLanterna(false);
        setTentativa(atual => atual + 1);
    }

    return (
        <View style={styles.container}>
            <CameraView
                key={`isbn-camera-${tentativa}`}
                style={styles.camera}
                facing="back"
                enableTorch={lanterna}
                barcodeScannerSettings={{
                    barcodeTypes: ['ean13']
                }}
                onBarcodeScanned={
                    cameraErro || processando.current
                        ? undefined
                        : codigoDetectado
                }
                onCameraReady={() => {
                    setCameraPronta(true);
                    setCameraErro('');
                }}
                onMountError={evento => {
                    const mensagem =
                        evento?.message ||
                        'Não foi possível iniciar a câmera do dispositivo.';

                    console.error('Crownly - erro na câmera:', mensagem);
                    setCameraErro(mensagem);
                    setCameraPronta(false);
                }}
            />

            <SafeAreaView
                style={StyleSheet.absoluteFillObject}
                pointerEvents="box-none"
            >
                <View style={styles.header}>
                    <Pressable
                        onPress={onClose}
                        style={styles.iconButton}
                        accessibilityLabel="Fechar scanner"
                    >
                        <Ionicons
                            name="close"
                            size={28}
                            color="#FFFFFF"
                        />
                    </Pressable>

                    <Text style={styles.title}>
                        Escanear ISBN
                    </Text>

                    <Pressable
                        onPress={() => setLanterna(valor => !valor)}
                        style={styles.iconButton}
                        accessibilityLabel={
                            lanterna ? 'Desligar lanterna' : 'Ligar lanterna'
                        }
                    >
                        <Ionicons
                            name={lanterna ? 'flash' : 'flash-outline'}
                            size={24}
                            color="#FFFFFF"
                        />
                    </Pressable>
                </View>

                <View style={styles.center}>
                    <View style={styles.scanFrame}>
                        <View style={[styles.corner, styles.topLeft]} />
                        <View style={[styles.corner, styles.topRight]} />
                        <View style={[styles.corner, styles.bottomLeft]} />
                        <View style={[styles.corner, styles.bottomRight]} />
                    </View>

                    {!cameraPronta && !cameraErro && (
                        <View style={styles.status}>
                            <ActivityIndicator
                                size="small"
                                color="#FFFFFF"
                            />
                            <Text style={styles.statusText}>
                                Inicializando câmera...
                            </Text>
                        </View>
                    )}
                </View>

                <View style={styles.footer}>
                    {cameraErro ? (
                        <>
                            <Ionicons
                                name="alert-circle-outline"
                                size={28}
                                color="#FFFFFF"
                            />

                            <Text style={styles.errorText}>
                                {cameraErro}
                            </Text>

                            <Pressable
                                onPress={reiniciarCamera}
                                style={styles.retryButton}
                            >
                                <Ionicons
                                    name="refresh-outline"
                                    size={19}
                                    color="#FFFFFF"
                                />
                                <Text style={styles.retryText}>
                                    Tentar novamente
                                </Text>
                            </Pressable>
                        </>
                    ) : (
                        <>
                            <Text style={styles.instruction}>
                                Aponte a câmera para o código de barras
                                na parte de trás do livro.
                            </Text>

                            <Text style={styles.hint}>
                                O Crownly reconhecerá o ISBN automaticamente.
                            </Text>

                            {cameraPronta && (
                                <Text style={styles.readyText}>
                                    Câmera inicializada
                                </Text>
                            )}
                        </>
                    )}
                </View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000'
    },

    camera: {
        flex: 1,
        width: '100%',
        height: '100%'
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
        paddingTop: 10
    },

    iconButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.42)'
    },

    title: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowRadius: 5
    },

    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },

    scanFrame: {
        width: '83%',
        height: 180,
        position: 'relative'
    },

    corner: {
        position: 'absolute',
        width: 35,
        height: 35,
        borderColor: '#FFFFFF',
        borderWidth: 3
    },

    topLeft: {
        top: 0,
        left: 0,
        borderBottomWidth: 0,
        borderRightWidth: 0,
        borderTopLeftRadius: 10
    },

    topRight: {
        top: 0,
        right: 0,
        borderBottomWidth: 0,
        borderLeftWidth: 0,
        borderTopRightRadius: 10
    },

    bottomLeft: {
        bottom: 0,
        left: 0,
        borderTopWidth: 0,
        borderRightWidth: 0,
        borderBottomLeftRadius: 10
    },

    bottomRight: {
        bottom: 0,
        right: 0,
        borderTopWidth: 0,
        borderLeftWidth: 0,
        borderBottomRightRadius: 10
    },

    status: {
        position: 'absolute',
        top: '75%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 15
    },

    statusText: {
        color: '#FFFFFF',
        fontSize: 12
    },

    footer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        paddingBottom: 34,
        gap: 10
    },

    instruction: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 20
    },

    hint: {
        color: '#D8D8D8',
        fontSize: 12,
        textAlign: 'center'
    },

    readyText: {
        color: '#D2F4D9',
        fontSize: 11,
        marginTop: 8
    },

    errorText: {
        color: '#FFFFFF',
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19
    },

    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 22,
        paddingVertical: 12,
        marginTop: 8,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.24)'
    },

    retryText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700'
    }
});