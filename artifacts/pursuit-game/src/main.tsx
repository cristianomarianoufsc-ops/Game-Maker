import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setBaseUrl } from "@workspace/api-client-react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// O ranking usa os hooks gerados do api-client-react, que precisam do
// QueryClient do react-query.
const queryClient = new QueryClient();

// Em produção o api-server é servido na mesma origem, em /api, então a
// base relativa padrão basta. Para apontar para outro servidor (ex.:
// o api-server local em dev sem o proxy do Vite), defina VITE_API_URL.
if (import.meta.env.VITE_API_URL) {
  setBaseUrl(import.meta.env.VITE_API_URL);
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
);
