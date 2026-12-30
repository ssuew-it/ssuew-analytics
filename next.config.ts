import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * firebase-admin ma opcjonalne zależności (m.in. @opentelemetry/api), których
   * nie instalujemy. Next próbował je spakować i budowanie padało na
   * „Cannot find module '@opentelemetry/api'". Pakiet zostaje po stronie
   * serwera jako zwykły import Node'a i problem znika.
   *
   * exceljs tak samo: jego unzipper sięga po @aws-sdk/client-s3. Arkusz i tak
   * powstaje dopiero w przeglądarce, z osobnej paczki.
   */
  serverExternalPackages: ["firebase-admin", "exceljs"],
};

export default nextConfig;
