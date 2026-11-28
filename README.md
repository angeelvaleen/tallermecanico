# VEXORA – Sistema de Gestión de Taller Mecánico

## 1. Descripción del proyecto

VEXORA es una aplicación web móvil orientada a la gestión de un taller mecánico. Permite administrar información relacionada con vehículos, clientes, servicios, diagnósticos, evidencias y otros procesos del taller.

El proyecto integra una aplicación frontend, una API de administración de datos y una base de datos, utilizando Docker para facilitar la ejecución de sus servicios.

## 2. Tecnologías utilizadas

| Tecnología | Función |
|---|---|
| Ionic 8 | Desarrollo de la aplicación móvil |
| Angular 20 | Framework del frontend |
| TypeScript | Lenguaje de programación |
| Directus 12.6.0 | Administración y API de datos |
| MariaDB 11.8 | Base de datos |
| Docker | Ejecución de contenedores |
| Docker Compose | Administración de servicios |

## 3. Arquitectura general

El proyecto está compuesto por los siguientes servicios:

- **Frontend Ionic:** interfaz de usuario y navegación de la aplicación.
- **Directus API:** administración de datos, autenticación y acceso a colecciones.
- **MariaDB:** almacenamiento de información.
- **Swagger:** documentación de la API.
- **CloudBeaver:** administración visual de bases de datos.

Los servicios se comunican mediante la red Docker `vexora_net`.

## 4. Requisitos previos

Para ejecutar el proyecto se necesita:

- Docker Desktop instalado y funcionando.
- Docker Compose disponible.
- Git instalado.
- Acceso al repositorio del proyecto.
- Configuración de variables de entorno correspondiente al entorno de ejecución.

## 5. Descargar el proyecto

Clonar el repositorio:

```bash
git clone https://github.com/angeelvaleen/tallermecanico.git
```

Entrar al directorio del proyecto:

```bash
cd tallermecanico/docker_moviles
```

## 6. Configuración inicial

Antes de levantar los contenedores:

1. Revisar el archivo `docker-compose.yml`.
2. Identificar los archivos de configuración de variables de entorno requeridos.
3. Configurar las credenciales de base de datos y Directus.
4. Verificar los volúmenes y las extensiones de Directus.
5. No compartir archivos `.env` ni credenciales en GitHub.

**Nota:** los nombres de las variables y los valores necesarios deben consultarse en los archivos de configuración del proyecto.

## 7. Levantar el proyecto con Docker

Desde la carpeta donde se encuentra `docker-compose.yml`, ejecutar:

```bash
docker compose up -d
```

Consultar el estado de los contenedores:

```bash
docker compose ps
```

Consultar los registros:

```bash
docker compose logs -f
```

Para consultar los registros de un servicio específico:

```bash
docker compose logs -f api
```

El nombre del servicio debe coincidir con el definido en `docker-compose.yml`.

## 8. Servicios y puertos

| Servicio | Puerto |
|---|---:|
| Aplicación Ionic | 8100 |
| Directus API | 8000 |
| Swagger | 8081 |
| CloudBeaver | 8978 |
| MariaDB | Según configuración de Docker Compose |

Direcciones locales habituales:

- Aplicación: `http://localhost:8100`
- Directus: `http://localhost:8000`
- Swagger: `http://localhost:8081`
- CloudBeaver: `http://localhost:8978`

El acceso depende de que los servicios estén levantados y de la configuración de puertos.

## 9. Estructura general del proyecto

```text
docker_moviles/
│
├── docker-compose.yml
│
├── mobile/
│   ├── src/
│   │   └── app/
│   │       ├── pages/
│   │       ├── services/
│   │       ├── guards/
│   │       └── components/
│   │
│   └── package.json
│
├── directus/
│   └── extensions/
│       ├── vexora-rls/
│       └── vexora-profile/
│
└── docs/
    └── MANUAL_ESTUDIO_VEXORA.md
```

Esta estructura es una referencia general; debe contrastarse con los directorios presentes en el repositorio.

## 10. Extensiones de Directus

VEXORA cuenta con extensiones propias:

- `vexora-rls`: relacionada con las reglas de acceso a los datos.
- `vexora-profile`: relacionada con funcionalidades del perfil de usuario.

Las extensiones se encuentran en el directorio `directus/extensions` y su disponibilidad en ejecución depende de cómo se monten y carguen dentro del contenedor de Directus.

En instalaciones nuevas debe comprobarse que el volumen de extensiones contenga los archivos necesarios.

## 11. Autenticación y permisos

La aplicación utiliza autenticación mediante Directus.

Los servicios del frontend gestionan las peticiones a la API y el acceso a la información según los permisos configurados.

El sistema contempla diferentes roles de usuario. Las acciones disponibles dependen de las reglas de acceso y permisos configurados en Directus y en la aplicación.

## 12. Detener el proyecto

Para detener los servicios:

```bash
docker compose down
```

Este comando detiene y elimina los contenedores del proyecto, pero conserva los volúmenes.

**Importante:** no utilizar `docker compose down -v` sin autorización, ya que puede eliminar los volúmenes y los datos almacenados.

## 13. Documentación adicional

Para estudiar la arquitectura y el funcionamiento interno de VEXORA, consultar:

`docs/MANUAL_ESTUDIO_VEXORA.md`

Este documento contiene información sobre la estructura del proyecto, módulos, servicios, autenticación, permisos y funcionamiento de sus componentes.

## 14. Consideraciones importantes

- No subir archivos `.env` ni credenciales.
- No eliminar volúmenes de Docker sin respaldo.
- No modificar las ramas principales sin autorización.
- Trabajar en ramas independientes para nuevos desarrollos.
- Verificar que los contenedores estén saludables antes de probar la aplicación.
- Comprobar que las extensiones de Directus estén correctamente cargadas.

## 15. Estado de la documentación

Este README describe la arquitectura y el procedimiento general de ejecución de VEXORA.

Los comandos, variables de entorno, nombres de servicios y configuración de instalación deben verificarse contra los archivos reales del repositorio antes de utilizarlo como guía de despliegue en una computadora nueva.

## 16. Estrategia de ramas Git

El proyecto utiliza las siguientes ramas:

| Rama | Propósito |
|---|---|
| `main` | Rama principal del proyecto original. |
| `develop` | Integración del desarrollo general. |
| `vexora/test` | Desarrollo y pruebas de las modificaciones de VEXORA. |
| `respaldo-vexora` | Respaldo del trabajo de VEXORA. |
| `feature/*` | Desarrollo de funcionalidades específicas. |

### Rama de trabajo de VEXORA

Para continuar trabajando en las modificaciones de VEXORA, utilizar:

```bash
git switch vexora/test
git pull origin vexora/test
```

No realizar cambios directamente en `main` ni en `respaldo-vexora` sin autorización.

Antes de comenzar a trabajar, verificar la rama actual:

```bash
git branch --show-current
```
