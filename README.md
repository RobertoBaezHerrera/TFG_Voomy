# Voomy Carpooling App

Aplicación móvil de carpooling construida con React Native y Expo, orientada a facilitar la coordinación de viajes compartidos entre conductores y pasajeros.  
El proyecto integra autenticación, gestión de rutas/viajes y persistencia en Supabase, con una arquitectura moderna basada en TypeScript.

---

## Tabla de contenidos

1. [Descripción general](#descripción-general)
2. [Objetivos del proyecto](#objetivos-del-proyecto)
3. [Características principales](#características-principales)
4. [Stack tecnológico](#stack-tecnológico)
5. [Arquitectura y estructura del proyecto](#arquitectura-y-estructura-del-proyecto)
6. [Requisitos previos](#requisitos-previos)
7. [Instalación y configuración](#instalación-y-configuración)
8. [Variables de entorno](#variables-de-entorno)
9. [Ejecución del proyecto](#ejecución-del-proyecto)
10. [Calidad de código](#calidad-de-código)
11. [Base de datos y Supabase](#base-de-datos-y-supabase)
12. [Internacionalización](#internacionalización)
13. [Flujo funcional sugerido](#flujo-funcional-sugerido)
14. [Troubleshooting](#troubleshooting)
15. [Roadmap sugerido](#roadmap-sugerido)
16. [Contribución](#contribución)
17. [Licencia](#licencia)

---

## Descripción general

**Voomy Carpooling App** es una aplicación móvil multiplataforma para compartir viajes.  
Su objetivo es conectar usuarios que realizan trayectos similares, mejorando la movilidad, reduciendo costos y optimizando ocupación vehicular.

La app está desarrollada sobre **Expo + React Native + TypeScript**, usando **Supabase** como backend (autenticación, base de datos y servicios asociados), y una base local con **SQLite** para soporte de datos en cliente.

---

## Objetivos del proyecto

- Facilitar la creación y búsqueda de viajes compartidos.
- Ofrecer una experiencia móvil fluida y moderna.
- Mantener una base de código escalable y tipada con TypeScript.
- Centralizar autenticación y persistencia en Supabase.
- Soportar localización e internacionalización de la interfaz.

---

## Características principales

- Aplicación móvil con navegación por pantallas y tabs.
- Autenticación de usuarios (integración con Supabase/Auth Session).
- Gestión de datos remotos mediante Supabase.
- Capa de consulta/caché de datos con TanStack React Query.
- Soporte de localización e i18n con `i18next` y `react-i18next`.
- Manejo de fecha/hora para viajes con `dayjs`.
- Integración de componentes nativos de Expo (location, sqlite, web-browser, etc.).
- Configuración preparada para Android, iOS y Web.

---

## Stack tecnológico

### Lenguajes

- TypeScript (principal)
- PLpgSQL (funciones/procedimientos de base de datos en Supabase)
- JavaScript (configuración y scripts)

### Frontend móvil

- React Native `0.81.5`
- React `19.1.0`
- Expo `~54.0.33`

### Navegación y estado de datos

- `@react-navigation/native`
- `@react-navigation/native-stack`
- `@react-navigation/bottom-tabs`
- `@tanstack/react-query`

### Backend y persistencia

- `@supabase/supabase-js`
- `expo-sqlite`

### Internacionalización y utilidades

- `i18next`
- `react-i18next`
- `expo-localization`
- `dayjs`

### UI y experiencia de usuario

- `@expo/vector-icons`
- `expo-linear-gradient`
- `react-native-toast-message`
- `sweetalert2`

### Calidad de código

- TypeScript
- ESLint (`eslint-config-expo`, `eslint-config-prettier`, `eslint-plugin-prettier`)
- Prettier

---

## Arquitectura y estructura del proyecto

Estructura principal del repositorio:

```text
.
├── App.tsx
├── index.ts
├── app.json
├── package.json
├── tsconfig.json
├── eslint.config.js
├── .env_example
├── assets/
├── src/
└── supabase/
```

### Descripción de carpetas clave

- **`src/`**: código fuente principal de la app (pantallas, componentes, servicios, hooks, navegación, utilidades, etc.).
- **`assets/`**: recursos estáticos (imágenes, íconos, fuentes y archivos de soporte visual).
- **`supabase/`**: configuración y artefactos asociados al backend (incluyendo lógica SQL/PLpgSQL, migraciones o scripts según la organización interna).

### Entradas de la aplicación

- **`index.ts`**: punto de arranque de la app.
- **`App.tsx`**: composición raíz de providers, navegación y árbol principal de UI.

---

## Requisitos previos

Antes de ejecutar el proyecto, asegúrate de tener instalado:

- Node.js (recomendado: versión LTS reciente)
- npm (incluido con Node.js)
- Expo CLI (opcional si usarás `npx expo`)
- Android Studio y/o Xcode (si ejecutarás en emulador/simulador nativo)
- Cuenta y proyecto en Supabase

---

## Instalación y configuración

1. Clona el repositorio:

```bash
git clone https://github.com/RobertoBaezHerrera/Voomy_Carpooling_App.git
cd Voomy_Carpooling_App
```

2. Instala dependencias:

```bash
npm install
```

3. Configura variables de entorno copiando el archivo de ejemplo:

```bash
cp .env_example .env
```

4. Completa los valores requeridos en `.env` (ver sección de variables).

---

## Variables de entorno

El proyecto incluye un archivo **`.env_example`** como referencia.  
Crea un `.env` local y define, como mínimo, las variables de Supabase (URL y anon key), además de cualquier variable adicional usada por la app.

Ejemplo genérico:

```env
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

> Nota: utiliza prefijos compatibles con Expo (`EXPO_PUBLIC_`) para variables que deban exponerse al cliente.

---

## Ejecución del proyecto

Scripts disponibles en `package.json`:

```bash
npm run start      # inicia Expo
npm run android    # ejecuta en Android
npm run ios        # ejecuta en iOS
npm run web        # ejecuta versión web
npm run lint       # ejecuta análisis estático
```

Flujo recomendado en desarrollo:

```bash
npm run start
```

Luego selecciona el destino (Android, iOS o Web) desde el panel/terminal de Expo.

---

## Calidad de código

El proyecto utiliza:

- **TypeScript** para tipado estático.
- **ESLint** para consistencia y detección de problemas.
- **Prettier** para formateo uniforme.

Ejecuta linting periódicamente:

```bash
npm run lint
```

---

## Base de datos y Supabase

La carpeta `supabase/` centraliza la parte de backend relacionada con:

- Definición/gestión de estructura de datos.
- Lógica en SQL/PLpgSQL.
- Posibles migraciones o scripts de mantenimiento.

Se recomienda:

- Versionar cambios de esquema y funciones SQL.
- Mantener entorno local/staging/prod separados.
- Aplicar políticas de seguridad (RLS) en tablas sensibles.

---

## Internacionalización

El proyecto incorpora i18n con:

- `i18next`
- `react-i18next`
- `expo-localization`

Esto permite adaptar la UI según idioma/región del dispositivo y escalar fácilmente a múltiples idiomas.

---

## Flujo funcional sugerido

1. Usuario inicia sesión o se registra.
2. Define trayecto/origen-destino y horario.
3. Publica viaje o busca viajes disponibles.
4. Consulta resultados y detalles.
5. Coordina y confirma viaje compartido.

Este flujo puede adaptarse según el estado actual de implementación de las pantallas/módulos dentro de `src/`.

---

## Troubleshooting

### Error de dependencias o lockfile

```bash
rm -rf node_modules package-lock.json
npm install
```

### Variables de entorno no detectadas

- Verifica que el archivo sea `.env` (no `.env.txt`).
- Revisa prefijos `EXPO_PUBLIC_` para variables usadas en cliente.
- Reinicia Expo después de cambios en variables.

### Problemas al conectar con Supabase

- Confirma URL y anon key.
- Revisa políticas de acceso (RLS) y permisos de tablas.
- Verifica conectividad de red y estado del proyecto en Supabase.

---

## Roadmap sugerido

- Mejorar matching inteligente de rutas por proximidad/horario.
- Sistema de reputación/calificaciones entre usuarios.
- Chat en tiempo real para coordinación previa al viaje.
- Notificaciones push para confirmaciones y cambios.
- Cobertura de pruebas unitarias e integración.

---

## Contribución

Si deseas contribuir:

1. Crea una rama de feature:
   ```bash
   git checkout -b feature/nombre-de-la-mejora
   ```
2. Realiza cambios y commits descriptivos.
3. Ejecuta lint antes de abrir PR:
   ```bash
   npm run lint
   ```
4. Abre un Pull Request con contexto técnico claro.

---

## Licencia

Define aquí la licencia del proyecto (por ejemplo, MIT, Apache-2.0, etc.)  
Si aún no existe una licencia formal, agrega el archivo `LICENSE` correspondiente.
