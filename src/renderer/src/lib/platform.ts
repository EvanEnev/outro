const { platform } = window.electron.process as { platform: string }

export const isMac = platform === 'darwin'
export const isAndroid = platform === 'android'
