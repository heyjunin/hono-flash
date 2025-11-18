import { Hono } from "hono";
import { html } from "hono/html";

export const testRoutes = new Hono()
  .get("/test", async (c) => {
    // Obtém a URL base da API
    const protocol = c.req.header("x-forwarded-proto") || 
                     (c.req.url.startsWith("https") ? "https" : "http");
    const host = c.req.header("host") || "localhost:3003";
    const baseUrl = `${protocol}://${host}`;

    // Usa template string direto ao invés do helper html para evitar escape incorreto
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Hono RPC Client Test</title>
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              min-height: 100vh;
              padding: 20px;
            }
            .container {
              max-width: 1200px;
              margin: 0 auto;
              background: white;
              border-radius: 12px;
              box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
              overflow: hidden;
            }
            header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            h1 {
              font-size: 2rem;
              margin-bottom: 10px;
            }
            .subtitle {
              opacity: 0.9;
              font-size: 0.9rem;
            }
            .content {
              padding: 30px;
            }
            .section {
              margin-bottom: 30px;
              padding: 20px;
              background: #f8f9fa;
              border-radius: 8px;
              border-left: 4px solid #667eea;
            }
            .section h2 {
              color: #333;
              margin-bottom: 15px;
              font-size: 1.3rem;
            }
            .form-group {
              margin-bottom: 15px;
            }
            label {
              display: block;
              margin-bottom: 5px;
              color: #555;
              font-weight: 500;
            }
            input, select, textarea {
              width: 100%;
              padding: 10px;
              border: 2px solid #e0e0e0;
              border-radius: 6px;
              font-size: 14px;
              transition: border-color 0.3s;
            }
            input:focus, select:focus, textarea:focus {
              outline: none;
              border-color: #667eea;
            }
            button {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 6px;
              font-size: 16px;
              font-weight: 600;
              cursor: pointer;
              transition: transform 0.2s, box-shadow 0.2s;
            }
            button:hover {
              transform: translateY(-2px);
              box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
            }
            button:active {
              transform: translateY(0);
            }
            button:disabled {
              opacity: 0.6;
              cursor: not-allowed;
            }
            .result {
              margin-top: 20px;
              padding: 15px;
              background: #1e1e1e;
              color: #d4d4d4;
              border-radius: 6px;
              font-family: "Courier New", monospace;
              font-size: 13px;
              overflow-x: auto;
              max-height: 400px;
              overflow-y: auto;
              white-space: pre-wrap;
              word-wrap: break-word;
            }
            .result.success {
              background: #1e3a1e;
              color: #90ee90;
            }
            .result.error {
              background: #3a1e1e;
              color: #ff6b6b;
            }
            .grid {
              display: grid;
              grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
              gap: 20px;
            }
            .loading {
              display: inline-block;
              width: 16px;
              height: 16px;
              border: 2px solid #fff;
              border-top-color: transparent;
              border-radius: 50%;
              animation: spin 0.6s linear infinite;
              margin-right: 8px;
            }
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
            .info {
              background: #e3f2fd;
              border-left: 4px solid #2196f3;
              padding: 15px;
              border-radius: 6px;
              margin-bottom: 20px;
            }
            .info code {
              background: rgba(33, 150, 243, 0.1);
              padding: 2px 6px;
              border-radius: 3px;
              font-family: monospace;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <header>
              <h1>🚀 Hono RPC Client Test</h1>
              <p class="subtitle">Teste a API usando RPC Client type-safe</p>
            </header>
            <div class="content">
              <div class="info">
                <strong>💡 Como funciona:</strong> Esta página usa o Hono Client (<code>hc</code>) 
                para fazer chamadas RPC type-safe na própria API. O código é executado no navegador 
                usando o tipo <code>AppType</code> exportado.
              </div>

              <div class="grid">
                <!-- Currency Conversion -->
                <div class="section">
                  <h2>💱 Currency Conversion</h2>
                  <div class="form-group">
                    <label>Amount:</label>
                    <input type="number" id="currencyAmount" value="100" step="0.01" />
                  </div>
                  <div class="form-group">
                    <label>From Currency:</label>
                    <select id="fromCurrency">
                      <option value="BRL">BRL (Real Brasileiro)</option>
                      <option value="USD">USD (US Dollar)</option>
                      <option value="EUR">EUR (Euro)</option>
                      <option value="GBP">GBP (British Pound)</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>To Currency (opcional):</label>
                    <select id="toCurrency">
                      <option value="">Auto-detect</option>
                      <option value="BRL">BRL</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                  <button id="currencyBtn">
                    Converter Moeda
                  </button>
                  <div id="currencyResult"></div>
                </div>

                <!-- Geolocation -->
                <div class="section">
                  <h2>🌍 Geolocation</h2>
                  <button id="geoBtn">
                    Detectar Localização
                  </button>
                  <div id="geoResult"></div>
                </div>

                <!-- Create Lead -->
                <div class="section">
                  <h2>📝 Create Lead</h2>
                  <div class="form-group">
                    <label>Name:</label>
                    <input type="text" id="leadName" value="John Doe" />
                  </div>
                  <div class="form-group">
                    <label>Email:</label>
                    <input type="email" id="leadEmail" value="test@example.com" />
                  </div>
                  <div class="form-group">
                    <label>Phone (opcional):</label>
                    <input type="text" id="leadPhone" value="+5511999999999" />
                  </div>
                  <div class="form-group">
                    <label>Product ID:</label>
                    <input type="text" id="leadProductId" value="g1-on" />
                  </div>
                  <button id="leadBtn">
                    Criar Lead
                  </button>
                  <div id="leadResult"></div>
                </div>

                <!-- Stats -->
                <div class="section">
                  <h2>📊 Statistics</h2>
                  <div class="form-group">
                    <label>Hours (default: 24):</label>
                    <input type="number" id="statsHours" value="24" min="1" max="720" />
                  </div>
                  <button id="statsBtn">
                    Obter Estatísticas
                  </button>
                  <div id="statsResult"></div>
                </div>
              </div>
            </div>
          </div>

          <script type="module">
            // Importa o Hono Client
            import { hc } from 'https://esm.sh/hono@4.10.6/client';
            
            // URL base da API
            const API_URL = ${JSON.stringify(baseUrl)};
            
            // Cria o cliente RPC
            // Nota: Em produção, você importaria o tipo AppType
            // Por enquanto, usamos 'any' mas mantemos a estrutura type-safe
            const client = hc(API_URL);
            
            // Helper para escapar HTML
            function escapeHtml(text) {
              const div = document.createElement('div');
              div.textContent = text;
              return div.innerHTML;
            }
            
            // Helper para mostrar resultado
            function showResult(elementId, data, isError = false) {
              const element = document.getElementById(elementId);
              if (!element) return;
              
              const className = isError ? 'result error' : 'result success';
              const jsonStr = JSON.stringify(data, null, 2);
              
              element.innerHTML = '<div class="' + className + '">' + escapeHtml(jsonStr) + '</div>';
            }
            
            // Helper para setar loading
            function setLoading(buttonId, isLoading) {
              const btn = document.getElementById(buttonId);
              if (!btn) return;
              
              if (isLoading) {
                btn.disabled = true;
                btn.innerHTML = '<span class="loading"></span>Carregando...';
              } else {
                btn.disabled = false;
                // Restaura texto original baseado no ID
                const texts = {
                  currencyBtn: 'Converter Moeda',
                  geoBtn: 'Detectar Localização',
                  leadBtn: 'Criar Lead',
                  statsBtn: 'Obter Estatísticas'
                };
                btn.innerHTML = texts[buttonId] || 'Enviar';
              }
            }
            
            // Testa conversão de moeda
            async function testCurrency() {
              const amount = parseFloat(document.getElementById('currencyAmount').value);
              const fromCurrency = document.getElementById('fromCurrency').value;
              const toCurrency = document.getElementById('toCurrency').value;
              
              setLoading('currencyBtn', true);
              
              try {
                const payload = {
                  amount,
                  fromCurrency,
                  ...(toCurrency && { toCurrency })
                };
                
                const res = await client.api.v1.currency.convert.$post({
                  json: payload
                });
                
                const data = await res.json();
                
                if (res.ok) {
                  showResult('currencyResult', data, false);
                } else {
                  showResult('currencyResult', data, true);
                }
              } catch (error) {
                showResult('currencyResult', {
                  error: error.message,
                  stack: error.stack
                }, true);
              } finally {
                setLoading('currencyBtn', false);
              }
            };
            
            // Testa geolocalização
            async function testGeo() {
              setLoading('geoBtn', true);
              
              try {
                const res = await client.api.v1.geo.$get();
                const data = await res.json();
                
                if (res.ok) {
                  showResult('geoResult', data, false);
                } else {
                  showResult('geoResult', data, true);
                }
              } catch (error) {
                showResult('geoResult', {
                  error: error.message,
                  stack: error.stack
                }, true);
              } finally {
                setLoading('geoBtn', false);
              }
            };
            
            // Testa criação de lead
            async function testCreateLead() {
              const name = document.getElementById('leadName').value;
              const email = document.getElementById('leadEmail').value;
              const phone = document.getElementById('leadPhone').value;
              const productId = document.getElementById('leadProductId').value;
              
              setLoading('leadBtn', true);
              
              try {
                const payload = {
                  name,
                  email,
                  ...(phone && { phone }),
                  ...(productId && { productId })
                };
                
                const res = await client.api.v1.leads.$post({
                  json: payload
                });
                
                const data = await res.json();
                
                if (res.ok) {
                  showResult('leadResult', data, false);
                } else {
                  showResult('leadResult', data, true);
                }
              } catch (error) {
                showResult('leadResult', {
                  error: error.message,
                  stack: error.stack
                }, true);
              } finally {
                setLoading('leadBtn', false);
              }
            };
            
            // Testa estatísticas
            async function testStats() {
              const hours = parseInt(document.getElementById('statsHours').value) || 24;
              
              setLoading('statsBtn', true);
              
              try {
                const res = await client.api.v1.stats.$get({
                  query: { hours }
                });
                
                const data = await res.json();
                
                if (res.ok) {
                  showResult('statsResult', data, false);
                } else {
                  showResult('statsResult', data, true);
                }
              } catch (error) {
                showResult('statsResult', {
                  error: error.message,
                  stack: error.stack
                }, true);
              } finally {
                setLoading('statsBtn', false);
              }
            }
            
            // Adiciona event listeners (script está no final do body, então DOM já está pronto)
            document.getElementById('currencyBtn')?.addEventListener('click', testCurrency);
            document.getElementById('geoBtn')?.addEventListener('click', testGeo);
            document.getElementById('leadBtn')?.addEventListener('click', testCreateLead);
            document.getElementById('statsBtn')?.addEventListener('click', testStats);
          </script>
        </body>
      </html>
    `;

    return c.html(htmlContent);
  });

export type TestRoutesType = typeof testRoutes;

