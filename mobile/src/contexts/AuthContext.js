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

            if (!dados?.usuario) {
                throw new Error('Sessão inválida.');
            }

            setToken(tokenSalvo);
            setUsuario(dados.usuario);

            await AsyncStorage.setItem('@crownly:usuario', JSON.stringify(dados.usuario));
        } catch {
            await limparSessao();
        } finally {
            setCarregando(false);
        }
    }

    async function salvarSessao(dados) {
        if (!dados?.token || !dados?.usuario) {
            throw new Error('A resposta de autenticação é inválida.');
        }

        await AsyncStorage.setItem('@crownly:token', dados.token);
        await AsyncStorage.setItem('@crownly:usuario', JSON.stringify(dados.usuario));

        setToken(dados.token);
        setUsuario(dados.usuario);
    }

    async function limparSessao() {
        await AsyncStorage.removeItem('@crownly:token');
        await AsyncStorage.removeItem('@crownly:usuario');

        setToken(null);
        setUsuario(null);
    }

    async function atualizarUsuario(novosDados) {
        if (!novosDados) return usuario;

        const usuarioAtualizado = {
            ...(usuario || {}),
            ...novosDados
        };

        await AsyncStorage.setItem('@crownly:usuario', JSON.stringify(usuarioAtualizado));

        setUsuario(usuarioAtualizado);

        return usuarioAtualizado;
    }

    async function login(identificador, senha) {
        const dados = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                identificador,
                senha
            })
        });

        await salvarSessao(dados);

        return dados;
    }

    async function cadastrar({ nome, username, email, senha, confirmarSenha }) {
        const dados = await api('/auth/cadastro', {
            method: 'POST',
            body: JSON.stringify({
                nome,
                username,
                email,
                senha,
                confirmarSenha
            })
        });

        await salvarSessao(dados);

        return dados;
    }

    async function logout() {
        await limparSessao();
    }

    return (
        <AuthContext.Provider value={{ usuario, token, carregando, login, cadastrar, logout, atualizarUsuario }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}