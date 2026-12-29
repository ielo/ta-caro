// A versão do @playwright/test no package.json tem que ser a mesma da imagem usada no pipeline.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'testes/navegador',
  outputDir: 'resultados-navegador', // o Playwright limpa essa pasta, então não pode ser a do JUnit
  forbidOnly: true,
  timeout: 20_000,
  reporter: [['list'], ['junit', { outputFile: 'test-results/navegador.xml' }]],
  use: { ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'pt-BR' },
  projects: [
    { name: 'iPhone', use: { ...devices['iPhone 15'] } },
    { name: 'Android', use: { ...devices['Pixel 7'] } },
  ],
});
