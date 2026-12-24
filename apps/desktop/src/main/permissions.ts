import { session } from 'electron'
import { isOurs } from './origin'

// Electron allows everything by default. We allow the camera, for our own screens only.
export function lockPermissions() {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, decide, details) => {
    const cameraOnly =
      permission === 'media' &&
      'mediaTypes' in details &&
      details.mediaTypes?.length === 1 &&
      details.mediaTypes[0] === 'video'
    decide(cameraOnly && isOurs(details.requestingUrl))
  })
  session.defaultSession.setPermissionCheckHandler(
    (_contents, permission, origin, details) =>
      permission === 'media' && details.mediaType === 'video' && isOurs(origin),
  )
}
