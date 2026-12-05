import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

import SyncStatus from "@/components/SyncStatus";
import { useFeeds } from "@/hooks/useFeeds";
import { useMqtt } from "@/hooks/useMqtt";
import {
  MqttService,
  SalvamentoPendenteError,
} from "@/services/mqtt/MqttService";
import { Feed } from "@/types/feed";
import FeedCard from "../components/FeedCard";

const MAX_AGENDAMENTOS = 15;

export default function WifiPetFeeder() {
  const params = useLocalSearchParams();
  const {
    feeds,
    addFeed,
    updateFeed,
    toggleFeed,
    removeFeed,
    salvando,
    statusSincronizacao,
  } = useFeeds();
  const { status, enviarComando, presenca } = useMqtt();

  const [menuConfiguracaoVisible, setMenuConfiguracaoVisible] = useState(false);
  const [manualFeedVisible, setManualFeedVisible] = useState(false);
  const [manualFeedTime, setManualFeedTime] = useState(5);
  const [selectedFeed, setSelectedFeed] = useState<Feed | null>(null);
  const ultimoNewFeedProcessado = useRef<string | null>(null);
  const ultimoEditFeedProcessado = useRef<string | null>(null);

  const alimentadorOnline = presenca === "online";
  const mqttService = MqttService.getInstance();

  const verificarConexao = () => {
    if (!mqttService.espEstaOnline()) {
      Alert.alert(
        "Alimentador desconectado",
        "Conecte o alimentador à internet para gerenciar os agendamentos.",
      );

      return false;
    }

    return true;
  };

  //le parametros da rota quando um novo agendamento eh criado
  useEffect(() => {
    const parametro = params.newFeed;

    if (typeof parametro !== "string" || !parametro) {
      return;
    }

    // Impede processar duas vezes o mesmo parâmetro
    if (ultimoNewFeedProcessado.current === parametro) {
      return;
    }

    ultimoNewFeedProcessado.current = parametro;

    // Remove o parâmetro da rota
    router.setParams({ newFeed: undefined });

    try {
      const parsedData = JSON.parse(parametro);

      const newFeedData: Feed = {
        id: parsedData.id || Date.now().toString(),
        time: parsedData.time || "00:00",
        durationSeconds: Number(parsedData.durationSeconds) || 5,
        enabled: parsedData.enabled ?? true,
        days: Array.isArray(parsedData.days) ? parsedData.days : [],
      };

      //verifica o limite de agendamentos
      if (feeds.length >= MAX_AGENDAMENTOS) {
        Alert.alert(
          "Limite máximo atingido",
          "Você atingiu o limite máximo de 15 agendamentos.",
        );
        return;
      }

      if (!mqttService.espEstaOnline()) {
        Alert.alert(
          "Alimentador desconectado",
          "Não foi possível salvar porque o alimentador está offline.",
        );
        return;
      }

      void (async () => {
        try {
          console.log("Iniciando salvamento:", newFeedData.id);

          await addFeed(newFeedData);

          console.log(
            "Agendamento salvo e confirmado pelo ESP32:",
            newFeedData.id,
          );
        } catch (error) {
          if (error instanceof SalvamentoPendenteError) {
            console.warn(
              "Agendamento enviado. Aguardando confirmação pela NVS.",
            );
          } else {
            console.error("Falha ao adicionar agendamento:", error);
          }
        }
      })();
    } catch (error) {
      console.error("Erro ao ler parâmetro:", error);
    }
  }, [params.newFeed, alimentadorOnline, addFeed, feeds.length]);

  //le parametros da rota quando um agendamento eh editado
  useEffect(() => {
    const parametro = params.updatedFeed;

    if (typeof parametro !== "string" || !parametro) {
      return;
    }

    //impede processar duas vezes a mesma edicao
    if (ultimoEditFeedProcessado.current === parametro) {
      return;
    }

    ultimoEditFeedProcessado.current = parametro;

    //remove o parametro da rota
    router.setParams({ updatedFeed: undefined });

    try {
      const parsedData = JSON.parse(parametro);

      if (!parsedData.id) {
        console.error("Agendamento editado sem ID.");
        return;
      }

      const updatedFeedData: Feed = {
        id: parsedData.id,
        time: parsedData.time,
        durationSeconds: Number(parsedData.durationSeconds),
        enabled: parsedData.enabled,
        days: Array.isArray(parsedData.days) ? parsedData.days : [],
      };

      if (!mqttService.espEstaOnline()) {
        Alert.alert(
          "Alimentador desconectado",
          "Não foi possível atualizar porque o alimentador está offline.",
        );
        return;
      }

      void (async () => {
        try {
          await updateFeed(updatedFeedData.id, updatedFeedData);

          console.log(
            "Agendamento atualizado e confirmado pelo ESP32:",
            updatedFeedData.id,
          );
        } catch (error) {
          if (error instanceof SalvamentoPendenteError) {
            console.warn("Edição enviada. Aguardando confirmação pela NVS.");
          } else {
            console.error("Falha ao editar agendamento:", error);
          }
        }
      })();
    } catch (error) {
      console.error("Erro ao ler parâmetro de edição:", error);
    }
  }, [params.updatedFeed, updateFeed]);

  const handleDeleteFeed = () => {
    if (!selectedFeed) return;
    if (!verificarConexao()) return;

    Alert.alert(
      "Excluir programação",
      `Deseja excluir a programação das ${selectedFeed.time}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            if (!verificarConexao() || !selectedFeed) return;

            try {
              await removeFeed(selectedFeed.id);

              //fecha o modal somente depos a confirmacao do ESP32
              setSelectedFeed(null);

              console.log("Agendamento excluído com sucesso.");
            } catch (error) {
              console.error("Falha ao excluir agendamento:", error);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.greenArea}>
        <Pressable
          style={styles.settingsButton}
          onPress={() => setMenuConfiguracaoVisible(true)}
        >
          <Feather name="settings" size={20} color="#087D6B" />
        </Pressable>
        <Pressable style={styles.layersButton}>
          <MaterialCommunityIcons
            name="layers-outline"
            size={21}
            color="#087D6B"
          />
        </Pressable>
        <Pressable
          style={styles.manualButton}
          onPress={() => setManualFeedVisible(true)}
        >
          <Text style={styles.manualText}>Manual Feed</Text>
        </Pressable>
      </View>

      <Modal
        visible={menuConfiguracaoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuConfiguracaoVisible(false)}
      >
        <View style={styles.menuBackground}>
          <Pressable
            style={styles.menuOverlay}
            onPress={() => setMenuConfiguracaoVisible(false)}
          />

          <View style={styles.sideMenu}>
            <Text style={styles.menuTitle}>Configurações</Text>

            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setMenuConfiguracaoVisible(false);
                router.push("/configuracao-wifi");
              }}
            >
              <Feather name="wifi" size={20} color="#087D6B" />
              <Text style={styles.menuItemText}>Configurar Wi-Fi</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <View style={styles.statusContainer}>
        <View
          style={[
            styles.statusIndicator,
            presenca === "online" &&
              status === "alimentando" &&
              styles.statusAlimentando,
            presenca !== "online" && styles.statusDesconectado,
          ]}
        />

        <Text style={styles.statusText}>
          {presenca === "offline"
            ? "Alimentador desconectado"
            : presenca === "desconhecido"
              ? "Verificando conexão..."
              : status === "alimentando"
                ? "Alimentando..."
                : "Alimentador pronto"}
        </Text>
      </View>

      <SyncStatus status={statusSincronizacao} online={alimentadorOnline} />

      <View style={styles.bottomArea}>
        <View style={styles.feedCountContainer}>
          <Text style={styles.feedCountText}>
            {feeds.length}/{MAX_AGENDAMENTOS} agendamentos
          </Text>
        </View>
        <ScrollView
          style={styles.feedScroll}
          contentContainerStyle={styles.feedList}
          showsVerticalScrollIndicator={false}
        >
          {feeds.map((feed) => (
            <FeedCard
              key={feed.id}
              time={feed.time}
              days={Array.isArray(feed.days) ? feed.days.join(", ") : feed.days}
              durationSeconds={feed.durationSeconds}
              enabled={feed.enabled}
              onToggle={async () => {
                if (!verificarConexao()) return;

                try {
                  await toggleFeed(feed.id);

                  console.log("Status do agendamento atualizado.");
                } catch (error) {
                  console.error("Falha ao alterar agendamento:", error);
                }
              }}
              onPress={() => setSelectedFeed(feed)}
            />
          ))}
        </ScrollView>

        <Pressable
          style={styles.addButton}
          disabled={salvando}
          onPress={() => {
            if (feeds.length >= MAX_AGENDAMENTOS) {
              Alert.alert(
                "Limite máximo atingido",
                "Você atingiu o limite máximo de 15 agendamentos.",
              );
              return;
            }

            if (!verificarConexao()) return;

            router.push("/add-feed");
          }}
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </Pressable>
      </View>

      <Modal
        visible={manualFeedVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManualFeedVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.manualModal}>
            <Text style={styles.manualModalTitle}>Alimentação manual</Text>
            <Text style={styles.manualModalDescription}>
              Escolha por quanto tempo o motor deve funcionar.
            </Text>
            <View style={styles.manualTimeContainer}>
              <Pressable
                style={styles.timeButton}
                onPress={() => setManualFeedTime((t) => Math.max(1, t - 1))}
              >
                <Text style={styles.timeButtonText}>−</Text>
              </Pressable>
              <Text style={styles.manualTime}>{manualFeedTime}s</Text>
              <Pressable
                style={styles.timeButton}
                onPress={() => setManualFeedTime((t) => Math.min(60, t + 1))}
              >
                <Text style={styles.timeButtonText}>+</Text>
              </Pressable>
            </View>
            <View style={styles.manualActions}>
              <Pressable
                style={styles.cancelManualButton}
                onPress={() => setManualFeedVisible(false)}
              >
                <Text style={styles.cancelManualText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.confirmManualButton}
                onPress={() => {
                  enviarComando(manualFeedTime);
                  setManualFeedVisible(false);
                }}
              >
                <Text style={styles.confirmManualText}>Confirmar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Detalhes/Excluir */}
      <Modal
        visible={!!selectedFeed}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedFeed(null)}
      >
        <Pressable
          style={styles.modalBackground}
          onPress={() => setSelectedFeed(null)}
        >
          <Pressable
            style={styles.modalContainer}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.modalTitle}>Programação</Text>
            {selectedFeed && (
              <>
                <Text style={styles.modalInfo}>{selectedFeed.time}</Text>
                <Text style={styles.modalSubtitle}>
                  {Array.isArray(selectedFeed.days)
                    ? selectedFeed.days.join(", ")
                    : selectedFeed.days}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Duração: {selectedFeed.durationSeconds} segundos
                </Text>
              </>
            )}
            <View style={styles.modalButtons}>
              <Pressable
                style={styles.editButton}
                onPress={() => {
                  if (!verificarConexao() || !selectedFeed) return;

                  const feedParaEditar = selectedFeed;

                  setSelectedFeed(null);

                  router.push({
                    pathname: "/add-feed",
                    params: {
                      editFeed: JSON.stringify(feedParaEditar),
                    },
                  });
                }}
              >
                <Text style={styles.editButtonText}>Editar</Text>
              </Pressable>
              <Pressable style={styles.deleteButton} onPress={handleDeleteFeed}>
                <Text style={styles.deleteButtonText}>Excluir</Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.cancelButton}
              onPress={() => setSelectedFeed(null)}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  greenArea: {
    height: 120,
    backgroundColor: "#05CFA5",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  settingsButton: {
    padding: 8,
  },
  layersButton: {
    padding: 8,
  },
  manualButton: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  manualText: { color: "#087D6B", fontWeight: "600" },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    backgroundColor: "#FFFFFF",
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#05CFA5",
    marginRight: 10,
  },
  statusAlimentando: { backgroundColor: "#FFB800" },
  statusDesconectado: { backgroundColor: "#FF3B30" },
  statusText: { fontSize: 14, color: "#333" },
  bottomArea: { flex: 1 },
  feedScroll: { flex: 1 },
  feedList: { padding: 15 },
  addButton: {
    position: "absolute",
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#05CFA5",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  modalBackground: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  manualModal: {
    width: "80%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  manualModalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  manualModalDescription: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  manualTimeContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  timeButton: {
    padding: 10,
    backgroundColor: "#EEE",
    borderRadius: 8,
  },
  timeButtonText: {
    fontSize: 20,
    fontWeight: "bold",
  },
  manualTime: {
    fontSize: 24,
    fontWeight: "bold",
    marginHorizontal: 20,
  },
  manualActions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelManualButton: {
    padding: 10,
  },
  cancelManualText: {
    color: "#666",
  },
  confirmManualButton: {
    padding: 10,
    backgroundColor: "#05CFA5",
    borderRadius: 8,
  },
  confirmManualText: {
    color: "#FFF",
    fontWeight: "bold",
  },
  modalContainer: {
    width: "80%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
  },
  modalInfo: {
    fontSize: 22,
    fontWeight: "bold",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#666",
    marginVertical: 2,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 10,
    marginVertical: 15,
  },
  editButton: {
    padding: 10,
    backgroundColor: "#EEE",
    borderRadius: 8,
  },
  editButtonText: {
    color: "#333",
  },
  deleteButton: {
    padding: 10,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
  },
  deleteButtonText: {
    color: "#FFF",
  },
  cancelButton: {
    marginTop: 5,
  },
  cancelButtonText: {
    color: "#666",
  },
  feedCountContainer: {
    paddingHorizontal: 15,
    paddingTop: 12,
    paddingBottom: 4,
  },

  feedCountText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },

  menuBackground: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0,0,0,0.4)",
  },

  menuOverlay: {
    ...StyleSheet.absoluteFill,
  },

  sideMenu: {
    width: "75%",
    maxWidth: 300,
    height: "100%",
    backgroundColor: "#FFFFFF",
    paddingTop: 60,
    paddingHorizontal: 20,
    elevation: 10,
  },

  menuTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333333",
    marginBottom: 25,
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    gap: 12,
  },

  menuItemText: {
    fontSize: 16,
    color: "#333333",
  },
});
