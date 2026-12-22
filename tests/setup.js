import '@testing-library/jest-dom/vitest'

// jsdom no implementa URL.createObjectURL (vistas previas de imágenes).
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => {}
