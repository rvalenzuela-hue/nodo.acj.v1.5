# NODO ACJ — Implementación de accesos institucionales

## Qué queda habilitado

- Acceso institucional visible en el encabezado del portal público.
- El acceso existente de administrador mediante los tres puntos se conserva sin cambios.
- Administración de cuentas Editor, Revisor y Supervisor desde la pestaña **Accesos**.
- Cuentas individuales de Firebase Authentication con correo y contraseña temporal.
- Asignación de módulos por usuario.
- El Editor necesita un Supervisor activo y sólo puede proponer cambios dentro de los módulos que tiene asignados.
- El Revisor consulta los módulos asignados, sin escribir.
- El Supervisor consulta los módulos asignados y revisa/aprueba o rechaza propuestas de los editores asignados; tampoco puede modificar directamente los registros.
- La aprobación de una propuesta no cambia automáticamente los datos. Dirección/Administración aplica el cambio autorizado en el módulo correspondiente.

## Orden obligatorio de implementación

### 1. Publicar reglas y funciones de Firebase

Desde una terminal, abre la carpeta principal del proyecto (la que contiene `firebase.json`) y ejecuta:

```bash
firebase login
firebase use sigeac-1fc0c
firebase deploy --only firestore:rules,functions:manageAccessUser,functions:reviewPendingChange
```

Si Firebase pregunta por permisos o confirmación, acepta el despliegue en el proyecto `sigeac-1fc0c` únicamente si ése es el proyecto donde actualmente funciona NODO.

### 2. Publicar el portal actualizado

Publica esta versión del proyecto mediante el mismo repositorio/proceso de Vercel que ya utilizas. Vercel detecta Vite y ejecuta `npm install` y `npm run build` según `vercel.json`.

No reemplaces ni borres variables de entorno existentes.

## Cómo crear los accesos

1. Entra a NODO con tu acceso administrativo habitual de los tres puntos. Ese acceso no cambia.
2. Abre la pestaña **Accesos**.
3. Para crear primero a una persona supervisora, captura nombre y correo, selecciona **Supervisor**, marca los módulos que podrá revisar y guarda.
4. Para crear un **Editor**, captura nombre y correo, selecciona **Editor**, marca sus módulos y elige al Supervisor responsable. El sistema no permitirá asignarle módulos que el Supervisor no tenga.
5. Para crear un **Revisor**, selecciona **Revisor** y marca los módulos que podrá consultar.
6. Al guardar una cuenta nueva, NODO muestra una contraseña temporal. Cópiala y entrégala directamente a la persona por un canal seguro.
7. La persona entra desde **Acceso institucional** en el portal público con su correo y contraseña.

## Prueba mínima

- Crear un Supervisor con un módulo.
- Crear un Editor y asignarle ese Supervisor y el mismo módulo.
- Entrar con el Editor: debe ver el módulo asignado y **Preparar cambios**, pero no debe poder guardar directamente cambios en los registros.
- Enviar una propuesta y entrar con el Supervisor: debe aparecer en **Revisiones pendientes**.
- Aprobar o rechazar la propuesta.
- Entrar con un Revisor: debe poder consultar los módulos asignados, sin poder modificar registros.

## Nota importante

La pantalla actual de propuestas recibe una descripción del cambio (registro afectado, cambio propuesto y referencia). No es todavía un editor de formularios que capture una copia de cada registro para que el Supervisor la aplique con un clic. La aprobación deja constancia y autoriza; Dirección/Administración debe realizar el cambio real en el módulo. Los permisos de Firestore bloquean la escritura directa de Editor, Revisor y Supervisor.
