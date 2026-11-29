import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function ConfiguracaoWifi() {
  const [ssid, setSsid] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const salvarConfiguracao = async () => {
    if (!ssid.trim() || !senha.trim()) {
      Alert.alert("Atenção", "Preencha o nome e a senha da rede Wi-Fi.");
      return;
    }

    try {
      const resposta = await fetch("http://192.168.4.1/configurar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ssid: ssid.trim(),
          senha: senha,
        }),
      });

      const resultado = await resposta.json();

      if (!resposta.ok) {
        throw new Error(
          resultado.mensagem || "Não foi possível configurar o Wi-Fi.",
        );
      }

      Alert.alert(
        "Configuração enviada",
        "As credenciais foram enviadas ao dispositvo. Aguarde a conexão com sua rede.",
      );
    } catch (erro) {
      console.error("Erro ao configurar Wi-Fi:", erro);

      Alert.alert(
        "Erro",
        "Não foi possível enviar os dados ao dispositivo. Verifique se o celular está conectado à rede Alimentador.",
      );
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color="#FFFFFF" />
        </Pressable>

        <Text style={styles.headerTitle}>Configurar Wi-Fi</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Feather name="wifi" size={35} color="#087D6B" />
        </View>

        <Text style={styles.title}>Conectar à rede Wi-Fi</Text>

        <Text style={styles.description}>
          Informe os dados da rede Wi-Fi na qual deseja conectar o alimentador
        </Text>

        <Text style={styles.label}>Nome da rede</Text>

        <TextInput
          style={styles.input}
          placeholder="Digite o nome da rede"
          value={ssid}
          onChangeText={setSsid}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Senha</Text>

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Digite a senha"
            value={senha}
            onChangeText={setSenha}
            secureTextEntry={!mostrarSenha}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Pressable
            onPress={() => setMostrarSenha(!mostrarSenha)}
            style={styles.eyeButton}
          >
            <Feather
              name={mostrarSenha ? "eye-off" : "eye"}
              size={20}
              color="#666666"
            />
          </Pressable>
        </View>

        <Pressable style={styles.saveButton} onPress={salvarConfiguracao}>
          <Feather name="save" size={19} color="#FFFFFF" />

          <Text style={styles.saveButtonText}>Salvar configuração</Text>
        </Pressable>

        <Text style={styles.info}>
          O alimentador precisa estar ao alcance da rede Wi-Fi informada.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },

  header: {
    height: 100,
    backgroundColor: "#05CFA5",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 25,
    gap: 20,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
  },

  content: {
    padding: 25,
  },

  iconContainer: {
    width: 75,
    height: 75,
    borderRadius: 40,
    backgroundColor: "#DDF8F0",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginVertical: 15,
  },

  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333333",
    textAlign: "center",
    marginTop: 10,
  },

  description: {
    fontSize: 14,
    color: "#777777",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 30,
    lineHeight: 21,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333333",
    marginBottom: 8,
    marginTop: 15,
  },

  input: {
    height: 50,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 10,
    paddingHorizontal: 15,
    fontSize: 15,
  },

  passwordContainer: {
    height: 50,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
  },

  passwordInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 15,
    fontSize: 15,
  },

  eyeButton: {
    padding: 12,
  },

  saveButton: {
    height: 52,
    backgroundColor: "#05CFA5",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 30,
  },

  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },

  info: {
    fontSize: 12,
    color: "#888888",
    textAlign: "center",
    marginTop: 20,
    lineHeight: 18,
  },
});
