# EcoPulso

Observatorio digital de consumo y retos sostenibles para aulas y laboratorios
universitarios. Proyecto IS-505 — Modelado Ágil de Software.

EcoPulso permite cargar lecturas de electricidad y agua, validar valores y
duplicados, consultar resúmenes semanales, comparar con una línea base,
visualizar alertas explicables y registrar acciones en retos de ahorro.

> El prototipo utiliza datos simulados y almacenamiento en memoria. Al reiniciar
> el servidor, las lecturas y acciones importadas durante la ejecución se
> pierden.

## Requisitos

### Ejecución local

- Node.js 24 o superior.
- npm incluido con Node.js.
- Go 1.22 o superior para las pruebas y el núcleo Go.

### Ejecución con Docker

- Docker Desktop con el motor Linux iniciado.
- Docker Compose incluido en Docker Desktop.

## Estructura principal

```text
.
├── .github/workflows/ci.yml   # Integración continua
├── data/                      # CSV de ejemplo
├── docs/                      # Planificación, modelado y tablero
├── scripts/build.mjs          # Generación de dist/
├── src/core.js                # Validación y cálculos del dominio
├── src/consumo.go             # Núcleo Go de validación
├── tests/                     # Pruebas JavaScript y Go
├── web/                       # Interfaz web
├── server.mjs                 # Servidor HTTP y API
├── Dockerfile                 # Imagen de producción
└── docker-compose.yml         # Ejecución local en contenedor
```

## Instalación y ejecución local

```powershell
npm install
npm start
```

La aplicación queda disponible en:

```text
http://localhost:3000
```

Comprobación del servicio:

```powershell
Invoke-WebRequest http://localhost:3000/api/health
```

Respuesta esperada:

```json
{"estado":"ok","servicio":"EcoPulso"}
```

Para desarrollo con recarga automática:

```powershell
npm run dev
```

## Variables de entorno

Se puede copiar `.env.example` como `.env` para ejecutar localmente:

```powershell
Copy-Item .env.example .env
```

Variables disponibles:

| Variable | Predeterminado | Descripción |
|---|---:|---|
| `PORT` | `3000` | Puerto HTTP del servidor |
| `WEB_PORT` | `3000` | Puerto publicado por Docker Compose |
| `UMBRAL_KWH` | `350` | Umbral de consumo eléctrico |
| `UMBRAL_LITROS` | `600` | Umbral de consumo de agua |
| `NODE_ENV` | `development` | Entorno de ejecución |

Estas variables no son secretos. No se deben agregar contraseñas, tokens ni
credenciales al repositorio.

## Pruebas y construcción

Pruebas JavaScript:

```powershell
npm test
```

Pruebas Go:

```powershell
go test ./...
```

Construcción de la distribución web:

```powershell
npm run build
```

La construcción copia los archivos necesarios a `dist/` y genera
`dist/version.json`.

## Pruebas funcionales principales

El proyecto verifica, entre otros, los siguientes casos:

- Rechazo de consumos negativos.
- Rechazo de valores no finitos y unidades inválidas.
- Detección de duplicados por unidad, fecha y espacio.
- Diferenciación entre lectura faltante y consumo cero.
- Cálculo de línea base sin mezclar unidades.
- Manejo seguro de línea base igual a cero.
- Resumen semanal, cobertura y alertas.
- Importación CSV con reporte de fila y motivo.
- Registro de acciones dentro de un reto.

## Ejecución con Docker

Construir la imagen:

```powershell
docker build -t ecopulso:local .
```

Ejecutar el contenedor:

```powershell
docker run --rm --name ecopulso -p 3000:3000 `
  -e NODE_ENV=production `
  -e PORT=3000 `
  -e UMBRAL_KWH=350 `
  -e UMBRAL_LITROS=600 `
  ecopulso:local
```

Verificar:

```text
http://localhost:3000
http://localhost:3000/api/health
```

También se puede ejecutar con Compose:

```powershell
docker compose up --build
```

Detenerlo:

```powershell
docker compose down
```

El Compose publica el puerto `3000` y contiene un healthcheck contra
`/api/health`.

## Integración continua

El workflow está en
`.github/workflows/ci.yml` y se ejecuta cuando hay:

- Un `push` a `main`.
- Un `pull_request` dirigido a `main`.

El pipeline realiza:

1. Descarga del repositorio.
2. Configuración de Node.js 24.
3. Instalación de dependencias con npm.
4. Ejecución de `npm test`.
5. Ejecución de `npm run build`.
6. Configuración de Go.
7. Ejecución de `go test ./tests/...`.
8. Ejecución de `go build ./...`.

Una contribución no debe fusionarse si las pruebas o la construcción fallan.

## Estrategia de ramas

- `main`: versión estable e integrada.
- `feature/<nombre>`: desarrollo de una funcionalidad.
- `fix/<nombre>`: corrección de un defecto.

Flujo recomendado:

```text
crear rama → implementar → ejecutar pruebas → abrir Pull Request →
revisión entre pares → CI exitoso → fusionar en main
```

Cada Pull Request debe relacionarse con una historia de usuario, un criterio de
aceptación y una prueba.

## API principal

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio |
| `GET` | `/api/lecturas` | Lecturas, espacios, umbrales y rechazos iniciales |
| `POST` | `/api/lecturas` | Registrar lecturas en JSON |
| `POST` | `/api/lecturas/csv` | Importar lecturas en CSV |
| `GET` | `/api/retos` | Consultar retos |
| `POST` | `/api/retos/:id/acciones` | Registrar una acción |
| `GET` | `/api/ejemplo.csv` | Descargar CSV de ejemplo |

Formato CSV esperado:

```csv
unidad,fecha,espacio,consumo
kWh,2026-11-23,Aula Verde - 101,48
LITROS,2026-11-23,Laboratorio de Biología,75
```

## Despliegue en Microsoft Azure

La imagen está preparada para Azure App Service para contenedores. El servidor
escucha en el puerto `3000`; por eso la aplicación de Azure debe configurarse
con `WEBSITES_PORT=3000`.

### Requisitos de Azure

- Suscripción de Azure activa.
- Azure CLI instalada.
- Docker Desktop iniciado.
- Permisos para crear un grupo de recursos, Azure Container Registry y App
  Service.

Iniciar sesión:

```powershell
az login
az account set --subscription "<SUBSCRIPTION_ID>"
```

### 1. Crear recursos

Usar nombres globalmente únicos para el registro y la aplicación:

```powershell
$RESOURCE_GROUP="rg-ecopulso"
$LOCATION="eastus"
$ACR_NAME="ecopulsoacr<UNICO>"
$APP_NAME="ecopulso-web-<UNICO>"
$PLAN_NAME="asp-ecopulso"

az group create `
  --name $RESOURCE_GROUP `
  --location $LOCATION

az acr create `
  --resource-group $RESOURCE_GROUP `
  --name $ACR_NAME `
  --sku Basic `
  --admin-enabled true

az appservice plan create `
  --name $PLAN_NAME `
  --resource-group $RESOURCE_GROUP `
  --location $LOCATION `
  --is-linux `
  --sku B1
```

### 2. Construir y publicar la imagen

```powershell
az acr login --name $ACR_NAME

$ACR_LOGIN_SERVER="$(az acr show --name $ACR_NAME --query loginServer --output tsv)"
$IMAGE="$ACR_LOGIN_SERVER/ecopulso:1.0.0"

docker build -t $IMAGE .
docker push $IMAGE
```

### 3. Crear la aplicación web

```powershell
$ACR_USER="$(az acr credential show --name $ACR_NAME --query username --output tsv)"
$ACR_PASSWORD="$(az acr credential show --name $ACR_NAME --query 'passwords[0].value' --output tsv)"

az webapp create `
  --resource-group $RESOURCE_GROUP `
  --plan $PLAN_NAME `
  --name $APP_NAME `
  --deployment-container-image-name $IMAGE `
  --docker-registry-server-url "https://$ACR_LOGIN_SERVER" `
  --docker-registry-server-user $ACR_USER `
  --docker-registry-server-password $ACR_PASSWORD
```

Configurar el puerto y los umbrales:

```powershell
az webapp config appsettings set `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME `
  --settings `
    WEBSITES_PORT=3000 `
    NODE_ENV=production `
    UMBRAL_KWH=350 `
    UMBRAL_LITROS=600
```

Reiniciar la aplicación:

```powershell
az webapp restart `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME
```

URL esperada:

```text
https://<APP_NAME>.azurewebsites.net
```

### 4. Verificar el despliegue

```powershell
$URL="https://<APP_NAME>.azurewebsites.net"
Invoke-WebRequest "$URL/api/health"
Invoke-WebRequest "$URL/"
```

También se debe comprobar en la interfaz:

1. Visualización del panel semanal.
2. Importación del CSV de ejemplo.
3. Rechazo de una lectura negativa.
4. Rechazo de una lectura duplicada.
5. Registro de una acción de reto.

Logs del contenedor:

```powershell
az webapp log config `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME `
  --docker-container-logging filesystem

az webapp log tail `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME
```

## Versionado y rollback en Azure

Cada imagen debe publicarse con una etiqueta inmutable, por ejemplo:

```text
1.0.0
1.0.1
```

No se recomienda utilizar únicamente `latest`.

Para volver a una versión estable:

```powershell
$STABLE_IMAGE="$ACR_LOGIN_SERVER/ecopulso:1.0.0"

az webapp config container set `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME `
  --docker-custom-image-name $STABLE_IMAGE `
  --docker-registry-server-url "https://$ACR_LOGIN_SERVER" `
  --docker-registry-server-user $ACR_USER `
  --docker-registry-server-password $ACR_PASSWORD

az webapp restart `
  --resource-group $RESOURCE_GROUP `
  --name $APP_NAME
```

Después del rollback, volver a verificar `/api/health`, la interfaz y el
recorrido de importación.

## Secretos y seguridad

- No guardar credenciales de Azure, contraseñas del ACR ni tokens en el código.
- No colocar secretos en `.env.example`, capturas ni documentación pública.
- Para una automatización futura con GitHub Actions, usar secretos del
  repositorio o autenticación OIDC de Azure.
- Los valores `UMBRAL_KWH` y `UMBRAL_LITROS` son configuración del prototipo y
  no sustituyen controles de autenticación o autorización.

## Entorno local reproducible si no hay Azure

Si no se dispone de una suscripción Azure, la práctica puede demostrarse con
Docker Compose:

```powershell
docker compose up --build
```

La evidencia debe incluir:

- Salida de `docker compose config`.
- Construcción exitosa de la imagen.
- Contenedor ejecutándose.
- Respuesta `200` de `/api/health`.
- Recorrido funcional y caso de error.
- Logs del contenedor.
- Instrucciones para detener y volver a iniciar la versión.

## Estado del proyecto

- Aplicación web funcional: sí.
- Pruebas JavaScript y Go: sí.
- Construcción de distribución: sí.
- Imagen Docker: validada localmente.
- Workflow de integración continua: sí.
- Persistencia permanente: pendiente.
- Despliegue Azure: requiere configurar recursos y credenciales de la
  suscripción.
