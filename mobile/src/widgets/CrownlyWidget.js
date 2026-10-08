
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

const cores = {
    fundo: '#F1EAF6',
    principal: '#60447D',
    secundario: '#75628D',
    destaque: '#A98BCC',
    claro: '#FFFFFF'
};

export default function CrownlyWidget({ width = 160, height = 160, dados = {} }) {
    const compacto = width < 240;
    const grande = width >= 240 && height >= 250;

    const sequencia = dados.ofensivaAtual ?? 0;
    const paginas = dados.paginasSemana ?? 0;
    const tempoHoje = dados.tempoHojeMinutos ?? 0;
    const meta = dados.metaMinutos ?? 40;
    const livro = dados.livroAtual ?? null;

    return (
        <FlexWidget
            style={{
                width: 'match_parent',
                height: 'match_parent',
                backgroundColor: cores.fundo,
                borderRadius: 22,
                padding: compacto ? 12 : 18,
                flexDirection: 'column',
                justifyContent: 'space-between'
            }}
        >
            <TextWidget
                text="Crownly"
                style={{
                    fontSize: compacto ? 13 : 16,
                    fontWeight: 'bold',
                    color: cores.principal
                }}
            />

            <FlexWidget style={{ flexDirection: 'column' }}>
                <TextWidget
                    text={`${sequencia} ${sequencia === 1 ? 'dia' : 'dias'}`}
                    style={{
                        fontSize: compacto ? 25 : 30,
                        fontWeight: 'bold',
                        color: cores.principal
                    }}
                />

                <TextWidget
                    text="de sequência"
                    style={{
                        fontSize: 11,
                        color: cores.secundario
                    }}
                />
            </FlexWidget>

            {!compacto && (
                <FlexWidget style={{ flexDirection: 'column' }}>
                    <TextWidget
                        text={`Meta de hoje: ${tempoHoje} / ${meta} min`}
                        style={{
                            fontSize: 12,
                            color: cores.secundario
                        }}
                    />
                </FlexWidget>
            )}

            {grande && (
                <FlexWidget style={{ flexDirection: 'column' }}>
                    <TextWidget
                        text="Livro atual"
                        style={{
                            fontSize: 12,
                            fontWeight: 'bold',
                            color: cores.principal
                        }}
                    />

                    <TextWidget
                        text={livro?.titulo || 'Nenhum livro em leitura'}
                        style={{
                            fontSize: 14,
                            color: cores.secundario
                        }}
                    />

                    <TextWidget
                        text={`${paginas} páginas nesta semana`}
                        style={{
                            fontSize: 12,
                            color: cores.principal
                        }}
                    />
                </FlexWidget>
            )}
        </FlexWidget>
    );
}
