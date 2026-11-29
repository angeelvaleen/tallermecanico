// VEXORA - Extension local de Directus (endpoint) para editar el perfil propio.
// Directus no aplica reglas custom de permisos en esta instalacion, por lo que
// la coleccion directus_users no es editable por los roles de la app. Este
// endpoint actualiza UNICAMENTE el usuario autenticado y solo los campos
// permitidos (nombre, apellido, descripcion y avatar). Nunca acepta rol,
// politicas, correo, contrasena ni estado; el id sale de `accountability` y no
// del body, de modo que un usuario no puede editar el perfil de otro.

import Busboy from 'busboy';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';

const ALLOWED_FIELDS = ['first_name', 'last_name', 'description', 'avatar'];
const NAME_MAX = 50;
const DESCRIPTION_MAX = 500;
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const AVATAR_ROLES = new Set(['Administrator', 'mechanic', 'assistant', 'client']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reject(res, status, message) {
  return res.status(status).json({
    errors: [{ message }],
  });
}

function normalizeText(value) {
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text.length ? text : null;
}

function detectImageType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  ) return 'image/jpeg';

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return 'image/png';

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';

  return null;
}

function parseAvatar(req) {
  return new Promise((resolve, reject) => {
    let sawFile = false;
    let fileTask = null;
    let parseError = null;

    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        // Busboy emite `partsLimit` cuando llega al valor configurado; el
        // contador incluye el boundary inicial. Con 2 se admite el único
        // archivo y el evento rechaza cualquier segundo campo o archivo.
        limits: { files: 1, fields: 0, parts: 2, fileSize: AVATAR_MAX_BYTES },
      });
    } catch {
      reject(new Error('La solicitud debe incluir una fotografía.'));
      return;
    }

    parser.on('file', (fieldName, stream, info) => {
      sawFile = true;

      if (fieldName !== 'file') {
        parseError = new Error('El campo de archivo no es válido.');
        stream.resume();
        return;
      }

      const chunks = [];
      stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      stream.on('limit', () => {
        parseError = new Error('La fotografía no puede superar 5 MB.');
      });

      fileTask = new Promise((resolveFile, rejectFile) => {
        stream.on('end', () => {
          if (stream.truncated) {
            rejectFile(new Error('La fotografía no puede superar 5 MB.'));
            return;
          }

          resolveFile({
            buffer: Buffer.concat(chunks),
            mimeType: String(info.mimeType || '').toLowerCase(),
          });
        });
        stream.on('error', rejectFile);
      });
    });

    parser.on('filesLimit', () => { parseError = new Error('Solo se permite una fotografía.'); });
    parser.on('fieldsLimit', () => { parseError = new Error('La solicitud contiene campos no permitidos.'); });
    parser.on('partsLimit', () => { parseError = new Error('La solicitud contiene partes no permitidas.'); });
    parser.on('error', reject);
    parser.on('finish', async () => {
      if (parseError) {
        reject(parseError);
        return;
      }
      if (!sawFile || !fileTask) {
        reject(new Error('Debes seleccionar una fotografía.'));
        return;
      }
      try {
        resolve(await fileTask);
      } catch (error) {
        reject(error);
      }
    });

    req.pipe(parser);
  });
}

export default function registerEndpoint(router, { services, database, getSchema, logger }) {
  const { UsersService } = services;

  router.post('/avatar', async (req, res) => {
    const userId = req.accountability?.user;

    if (!userId) {
      return reject(res, 401, 'Debes iniciar sesión para subir una fotografía.');
    }

    try {
      const role = req.accountability.role
        ? await database('directus_roles')
          .select('name')
          .where('id', req.accountability.role)
          .first()
        : null;

      if (req.accountability.admin !== true && !AVATAR_ROLES.has(role?.name ?? '')) {
        return reject(res, 403, 'Tu rol no puede subir fotografías de perfil.');
      }

      const { buffer, mimeType } = await parseAvatar(req);
      if (buffer.length === 0) {
        return reject(res, 400, 'La fotografía está vacía.');
      }
      if (!AVATAR_TYPES.has(mimeType)) {
        return reject(res, 400, 'Formato no permitido. Usa JPG, PNG o WEBP.');
      }

      const actualType = detectImageType(buffer);
      const normalizedType = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
      if (!actualType || actualType !== normalizedType) {
        return reject(res, 400, 'El contenido del archivo no coincide con una imagen válida.');
      }

      const extension = actualType === 'image/jpeg' ? 'jpg' : actualType.split('/')[1];
      // Directus no toma uploaded_by del payload de confianza de la extensión:
      // lo deriva de accountability.user. Se eleva solo este servicio interno,
      // después de validar sesión/rol/archivo, conservando el usuario real para
      // que el archivo quede atribuido a quien inició la solicitud.
      const uploadAccountability = {
        ...req.accountability,
        admin: true,
      };
      const filesService = new services.FilesService({
        knex: database,
        schema: await getSchema(),
        accountability: uploadAccountability,
      });
      const fileId = await filesService.uploadOne(Readable.from(buffer), {
        filename_download: `avatar-${randomUUID()}.${extension}`,
        title: 'Fotografía de perfil',
        type: actualType,
        filesize: buffer.length,
        uploaded_by: userId,
      });

      const savedFile = await database('directus_files')
        .select('uploaded_by')
        .where('id', fileId)
        .first();
      if (savedFile?.uploaded_by !== userId) {
        logger.error({
          fileId,
          authenticatedUserId: userId,
          uploadedBy: savedFile?.uploaded_by ?? null,
          role: role?.name ?? null,
        }, 'vexora-profile: el avatar no quedó asociado al usuario autenticado');
        return reject(res, 500, 'No se pudo asociar la fotografía a tu cuenta.');
      }

      return res.json({ data: { id: fileId } });
    } catch (error) {
      if (error instanceof Error && /fotografía|archivo|solicitud|formato|campo|partes/i.test(error.message)) {
        return reject(res, 400, error.message);
      }
      logger.error(error, 'vexora-profile: no se pudo subir la fotografía');
      return reject(res, 500, 'No se pudo subir la fotografía. Intenta de nuevo.');
    }
  });

  router.patch('/me', async (req, res) => {
    const userId = req.accountability?.user;

    if (!userId) {
      return reject(res, 401, 'Debes iniciar sesion para editar tu perfil.');
    }

    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return reject(res, 400, 'Los datos del perfil no son validos.');
    }

    const received = Object.keys(body);

    if (!received.length) {
      return reject(res, 400, 'No hay cambios para guardar.');
    }

    const notAllowed = received.filter((field) => !ALLOWED_FIELDS.includes(field));

    if (notAllowed.length) {
      return reject(
        res,
        400,
        `No esta permitido modificar: ${notAllowed.join(', ')}.`,
      );
    }

    const payload = {};

    if (Object.prototype.hasOwnProperty.call(body, 'first_name')) {
      const firstName = normalizeText(body.first_name);

      if (firstName === undefined) {
        return reject(res, 400, 'El nombre no es valido.');
      }

      if (firstName === null) {
        return reject(res, 400, 'El nombre no puede estar vacio.');
      }

      if (firstName.length > NAME_MAX) {
        return reject(res, 400, `El nombre no puede superar ${NAME_MAX} caracteres.`);
      }

      payload.first_name = firstName;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'last_name')) {
      const lastName = normalizeText(body.last_name);

      if (lastName === undefined) {
        return reject(res, 400, 'El apellido no es valido.');
      }

      if (lastName && lastName.length > NAME_MAX) {
        return reject(res, 400, `El apellido no puede superar ${NAME_MAX} caracteres.`);
      }

      payload.last_name = lastName;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'description')) {
      const description = normalizeText(body.description);

      if (description === undefined) {
        return reject(res, 400, 'La descripcion no es valida.');
      }

      if (description && description.length > DESCRIPTION_MAX) {
        return reject(
          res,
          400,
          `La descripcion no puede superar ${DESCRIPTION_MAX} caracteres.`,
        );
      }

      payload.description = description;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'avatar')) {
      const role = req.accountability.role
        ? await database('directus_roles')
          .select('name')
          .where('id', req.accountability.role)
          .first()
        : null;

      if (
        req.accountability.admin !== true &&
        !AVATAR_ROLES.has(role?.name ?? '')
      ) {
        return reject(res, 403, 'Tu rol no puede cambiar fotografias de perfil.');
      }

      const avatar = body.avatar;

      if (avatar !== null && (typeof avatar !== 'string' || !UUID_PATTERN.test(avatar))) {
        return reject(res, 400, 'La fotografia no es valida.');
      }

      if (avatar) {
        const file = await database('directus_files')
          .select('id', 'uploaded_by', 'type', 'filesize')
          .where('id', avatar)
          .first();

        if (!file) {
          return reject(res, 400, 'La fotografia no existe en Directus.');
        }

        if (file.uploaded_by !== userId) {
          return reject(res, 403, 'Solo puedes usar fotografias subidas por tu usuario.');
        }

        if (!AVATAR_TYPES.has(file.type)) {
          return reject(res, 400, 'La fotografia debe ser JPG, PNG o WEBP.');
        }

        if (Number(file.filesize) > AVATAR_MAX_BYTES) {
          return reject(res, 400, 'La fotografia no puede superar 5 MB.');
        }
      }

      payload.avatar = avatar;
    }

    try {
      const schema = await getSchema();
      const usersService = new UsersService({
        knex: database,
        schema,
        accountability: null,
      });

      await usersService.updateOne(userId, payload);

      const updated = await usersService.readOne(userId, {
        fields: ['id', 'email', 'first_name', 'last_name', 'description', 'avatar'],
      });

      return res.json({ data: updated });
    } catch (error) {
      logger.error(error, 'vexora-profile: no se pudo actualizar el perfil');
      return reject(res, 500, 'No se pudo guardar el perfil. Intenta de nuevo.');
    }
  });
}
