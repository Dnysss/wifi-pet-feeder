//tipo de programacao
export type Feed = {
  id: string;
  time: string;
  durationSeconds: number;
  enabled: boolean;
  days: string[];
};

export type AlimentadorStatus = "pronto" | "alimentando" | "desconectado";
