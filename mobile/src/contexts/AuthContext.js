import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
    const [usuario, setUsuario] = useState(null);
    const [token, setToken] = useState(null);
    const [carregando, setCarregando] = useState(true);

    useEffect(() => {
        carregarSessao();
    }, []);

    async function carregarSessao() {
        try {
            const tokenSalvo = await AsyncStorage.getItem('@crownly:token');

            if (!tokenSalvo) {
                setUsuario(null);
                setToken(null);
                return;
            }

            const dados = await api('/auth/me', {
                headers: {
                    Authorization: `Bearer ${tokenSalvo}`
                }
            });

            setToken(tokenSalvo);
            setUsuario(dados.usuario);
        } catch {
            await AsyncStorage.removeItem('@crownly:token');
            await AsyncStorage.removeItem('@crownly:usuario');

            setToken(null);
            setUsuario(null);
        } finally {
            setCarregando(false);
        }
    }

    async function salvarSessao(dados) {
        await AsyncStorage.setItem(
            '@crownly:token',
            dados.token
        );

        await AsyncStorage.setItem(
            '@crownly:usuario',
            JSON.stringify(dados.usuario)
        );

        setToken(dados.token);
        setUsuario(dados.usuario);
    }

    async function login(identificador, senha) {
        const dados = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                identificador,
                senha
            })
        });

        if (!dados?.token || !dados?.usuario) {
            throw new Error(
                dados?.mensagem ||
                'Não foi possível entrar na sua conta.'
            );
        }

        await salvarSessao(
            dados
        );

        return dados;
    }

    async function cadastrar(nomeOuDados, username, email, senha) {
        const dadosCadastro = typeof nomeOuDados === 'object'
            ? nomeOuDados
            : {
                nome: nomeOuDados,
                username,
                email,
                senha
            };

        const dados = await api('/auth/cadastro', {
            method: 'POST',
            body: JSON.stringify(dadosCadastro)
        });

        if (dados?.token && dados?.usuario) {
            await salvarSessao(
                dados
            );
        }

        return dados;
    }

    async function logout() {
        await AsyncStorage.removeItem('@crownly:token');
        await AsyncStorage.removeItem('@crownly:usuario');

        setToken(null);
        setUsuario(null);
    }

    return (
        <AuthContext.Provider
            value={{
                usuario,
                token,
                carregando,
                login,
                cadastrar,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}