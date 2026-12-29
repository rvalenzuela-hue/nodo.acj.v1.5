# NODO ACJ 1.5.1 — Instalación de accesos
29 de diciembre de 2026

## 1. Antes de publicar

- Conserva el ZIP original y la versión de producción que está funcionando.
- Abre https://console.firebase.google.com/ y selecciona el proyecto existente. Confirma que el ID es **sigeac-1fc0c**. Si es diferente, no ejecutes el script; hay que ajustar el ID y la configuración.
- En Firestore Database → Reglas, copia el contenido de las reglas actualmente publicadas y guarda una copia de respaldo (por ejemplo, en un documento de texto o de Drive). Publicar el archivo nuevo sustituye las reglas en uso.
- En Authentication comprueba que el método Correo electrónico/contraseña está habilitado. Si ya funciona el acceso de los tres puntos, normalmente ya está habilitado.
- Se requieren permisos de despliegue sobre ese proyecto y plan Firebase Blaze para publicar Functions. No compartas claves, contraseñas ni tokens con nadie.
- Anota el nombre exacto del proyecto Vercel que ya sirve NODO y su dirección actual. No crees un proyecto nuevo.

## 2. Publicar Firebase sin instalar programas en tu computadora

1. Descarga el archivo NODO-ACJ-v1.5.1-ACCESOS.zip; no hace falta descomprimirlo en Windows.
2. Abre https://shell.cloud.google.com/ con tu cuenta autorizada de Google. Esto es una terminal en la nube, no el CMD de tu laptop. Si solicita autorización para abrir Cloud Shell, acéptala.
3. En la barra de Cloud Shell abre el menú de tres puntos de la terminal, selecciona Upload / Subir y elige el ZIP. (Estos tres puntos son de Google Cloud Shell, no de NODO).
4. Copia las siguientes líneas completas en Cloud Shell y pulsa Enter:

    unzip -o ~/NODO-ACJ-v1.5.1-ACCESOS.zip -d ~/nodo-acj-151
    cd ~/nodo-acj-151/nodo.acj.v1.5-main

5. Ejecuta:

    bash PUBLICAR-FIREBASE.sh

6. Cuando el script pregunte, escribe PUBLICAR y pulsa Enter, únicamente si confirmaste el proyecto y el respaldo de reglas. Si Firebase solicita iniciar sesión, ejecuta:

    npx --yes firebase-tools@14.27.0 login --no-localhost

   Sigue el enlace de autenticación de Google, regresa y ejecuta nuevamente el script. Si el despliegue reporta error o el proyecto no aparece con tu cuenta, detente; no publiques el portal nuevo todavía. No debes instalar software en tu equipo.
7. Espera a que aparezca FIREBASE LISTO. Se publican exclusivamente manageAccessUser, submitPendingChange y reviewPendingChange y las reglas. No se tocan las funciones de firma ni de correo.

## 3. Publicar el portal en el Vercel que YA tienes

Desde la misma ventana Cloud Shell y en la misma carpeta:

1. Inicia sesión con la cuenta propietaria de tu Vercel:

    npx --yes vercel@latest login

2. Vincula la carpeta con el sitio EXISTENTE:

    npx --yes vercel@latest link

   Selecciona la cuenta/equipo correcto. Cuando pregunte si deseas vincular un proyecto existente, acepta y selecciona EXACTAMENTE el proyecto que ya usa NODO. No crees otro. Si no aparece, detente.

3. Genera una versión de prueba (no sustituye el dominio de producción si el proyecto ya tiene producción):

    npx --yes vercel@latest deploy

   Abre la dirección que muestre. La portada debe tener "Acceso institucional" en el encabezado y "Acceso al espacio privado" junto a Portal de Firmas. Los tres puntos inferiores siguen ahí. Comprueba también que abre el formulario de correo y contraseña. Si el proyecto tiene variables distintas entre Preview y Production, revisa la configuración: no borres ni sustituyas las variables existentes.

4. Una vez confirmado, publica en el sitio habitual:

    npx --yes vercel@latest deploy --prod

   Abre de nuevo la dirección habitual de NODO en una ventana privada. Debe mostrar los dos botones de acceso. Al final de la portada se identifica NODO v1.5.1. También puedes añadir /nodo-version.txt a la dirección habitual para confirmar la versión publicada.

Si usas el repositorio de GitHub que ya estaba conectado a Vercel, mantén estos mismos archivos en ese repositorio; una futura publicación desde el código antiguo podría volver a sustituir la versión corregida. El ZIP contiene código fuente, compilación dist y pruebas. No es necesario subir node_modules. Vercel vuelve a compilar usando sus variables existentes.

## 4. Dar acceso

1. Entra con los tres puntos de NODO como siempre.
2. Abre Accesos → Usuarios institucionales.
3. Para dar acceso únicamente de revisión, selecciona Revisor, captura nombre/correo, marca los módulos y pulsa Crear cuenta y otorgar acceso.
4. Para permitir cambios supervisados, crea primero un Supervisor con los módulos correspondientes. Luego crea un Editor supervisado, selecciónalo como responsable y marca los módulos autorizados.
5. Si la cuenta es nueva, aparecerá su contraseña temporal. Copia y entrega las credenciales por un canal privado. La persona entra por Acceso institucional y puede cambiar la contraseña. Si el correo ya tenía cuenta en Firebase, conserva la contraseña existente; puedes usar Restablecer contraseña si procede.
6. Los permisos previamente registrados sin cuenta Authentication deben editarse y guardarse de nuevo, para vincular la identidad correctamente. No se debe otorgar el rol Administrador mediante esta pantalla.
7. Editar / activar permite cambiar permisos. Suspender bloquea el acceso. Las cuentas firmantes tienen su propia pestaña; el acceso administrativo por los tres puntos no se modificó.

## 5. Prueba final con una cuenta de control

- Crea un Supervisor y un Editor con el módulo Participantes de la Prima. Crea también un Revisor.
- Usa ventanas privadas diferentes para entrar con cada cuenta.
- Revisor: sólo lee su módulo.
- Editor: abre un registro autorizado y pulsa Preparar cambios. Elige un registro de prueba y cambia un campo habilitado (por ejemplo, Observaciones). Enviar no modifica el registro.
- Supervisor: entra a Revisiones pendientes, compara Antes y Propuesto y pulsa Aprobar y aplicar. Sólo entonces se cambia el registro; el historial registra quién resolvió. Rechazar conserva el valor anterior.
- Si el registro fue cambiado durante la revisión, NODO bloquea la aprobación; rechaza la propuesta y solicita otra.
- Suspende el acceso de prueba y comprueba que no puede volver a entrar.
- Si el portal ya estaba cargado, recarga la página o utiliza una ventana privada; verifica v1.5.1 antes de probar.

## Qué cubre esta versión

La vista de usuarios institucionales es independiente de la Mesa de Trabajo administrativa: muestra los registros de las colecciones autorizadas, con búsqueda, detalle y paginación. Los editores pueden enviar cambios estructurados en los campos de texto habilitados del catálogo functions/access-catalog.json; la aprobación aplica el cambio de manera transaccional. Para altas, bajas, decisiones, pagos, firmas u otros campos que requieren procesos específicos, se ofrece una solicitud manual: su aprobación deja registro, y Administración realiza la operación con el módulo original. No se concede acceso automático a Google Drive, porque los archivos de Drive conservan sus permisos propios, ni al Portal de Firmas (que mantiene sus cuentas separadas). No se ha desplegado esta versión en tu cuenta: falta tu publicación en Firebase y Vercel.

## Referencias oficiales
- Google Cloud Shell, subir archivos: https://docs.cloud.google.com/shell/docs/uploading-and-downloading-files
- Firebase, deploy parcial: https://firebase.google.com/docs/functions/manage-functions?hl=es
- Vercel, vincular proyecto: https://vercel.com/docs/cli/link
- Vercel, publicación desde CLI: https://vercel.com/docs/projects/deploy-from-cli
