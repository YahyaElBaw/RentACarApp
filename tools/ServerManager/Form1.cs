using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace ServerManager
{
    public enum ServerState
    {
        Stopped,
        Starting,
        Running,
        Stopping
    }

    public partial class Form1 : Form
    {
        private ServerState _serverState = ServerState.Stopped;
        private Process? _serverProcess = null;
        private Process? _webPreviewProcess = null;
        private readonly System.Windows.Forms.Timer _healthTimer = new();
        private readonly HttpClient _httpClient = new() { Timeout = TimeSpan.FromSeconds(2) };
        
        private string _rootDir = "";
        private string _backendDir = "";
        private string _localIp = "127.0.0.1";
        private int _serverPort = 3000;

        // UI Controls
        private Panel _pnlHeader = null!;
        private PictureBox _picLogo = null!;
        private Label _lblTitle = null!;
        private Label _lblVersion = null!;
        private Label _lblSubtitle = null!;
        private Button _btnCheckUpdate = null!;

        // Network Card
        private Panel _pnlNetwork = null!;
        private Label _lblLanInfo = null!;
        private Label _lblApiUrl = null!;
        private Button _btnCopyApi = null!;
        private Label _lblWebUrl = null!;
        private Button _btnCopyWeb = null!;

        // Server Card
        private GroupBox _grpServer = null!;
        private Label _lblServerBadge = null!;
        private Label _lblServerDetails = null!;
        private Button _btnStartServer = null!;
        private Button _btnStopServer = null!;
        private Button _btnRestartServer = null!;

        // Client Card
        private GroupBox _grpClient = null!;
        private Button _btnLaunchDesktop = null!;
        private Button _btnLaunchWeb = null!;
        private Button _btnStopWeb = null!;

        // Maintenance Card
        private GroupBox _grpTools = null!;
        private Button _btnInstallDeps = null!;
        private Button _btnFirewall = null!;
        private Button _btnPingTest = null!;

        // Logs Console
        private Panel _pnlLogHeader = null!;
        private Label _lblLogTitle = null!;
        private CheckBox _chkAutoScroll = null!;
        private Button _btnClearLogs = null!;
        private RichTextBox _rtbLogs = null!;

        private StatusStrip _statusStrip = null!;
        private ToolStripStatusLabel _statusLabel = null!;

        public Form1()
        {
            InitializeComponentManual();
            InitializeLauncher();
        }

        private void InitializeComponentManual()
        {
            this.Text = "DJERBA RENT A CAR - Lanceur & Contrôleur Serveur";
            this.Size = new Size(960, 760);
            this.MinimumSize = new Size(880, 680);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            this.BackColor = Color.FromArgb(248, 250, 252); // slate-50

            // Load application icon
            try
            {
                using var stream = typeof(Form1).Assembly.GetManifestResourceStream("ServerManager.app.ico");
                if (stream != null) this.Icon = new Icon(stream);
                else this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch { }

            // ==========================================
            // HEADER PANEL
            // ==========================================
            _pnlHeader = new Panel
            {
                Dock = DockStyle.Top,
                Height = 74,
                BackColor = Color.FromArgb(15, 23, 42), // slate-900
                Padding = new Padding(20, 12, 20, 12)
            };

            _picLogo = new PictureBox
            {
                Size = new Size(48, 48),
                Location = new Point(20, 13),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.Transparent
            };
            if (this.Icon != null) _picLogo.Image = this.Icon.ToBitmap();

            _lblTitle = new Label
            {
                Text = "DJERBA RENT A CAR",
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                ForeColor = Color.White,
                AutoSize = true,
                Location = new Point(78, 12)
            };

            var appVer = typeof(Form1).Assembly.GetName().Version;
            string verStr = appVer != null ? $"v{appVer.Major}.{appVer.Minor}.{appVer.Build}" : "v3.5.1";

            _lblVersion = new Label
            {
                Text = $"{verStr}  •  LANCEUR & SERVEUR LAN",
                UseMnemonic = false,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(99, 102, 241), // indigo-500
                AutoSize = true,
                Location = new Point(345, 18)
            };

            _lblSubtitle = new Label
            {
                Text = "Gestionnaire tout-en-un : Démarrage du Serveur Backend, Détection IP LAN & Lancement Client",
                UseMnemonic = false,
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(148, 163, 184), // slate-400
                AutoSize = true,
                Location = new Point(80, 42)
            };

            _btnCheckUpdate = new Button
            {
                Text = "🔄 Mise à jour",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(79, 70, 229), // indigo-600
                FlatStyle = FlatStyle.Flat,
                Size = new Size(130, 32),
                Location = new Point(790, 20),
                Cursor = Cursors.Hand
            };
            _btnCheckUpdate.FlatAppearance.BorderSize = 0;
            _btnCheckUpdate.Click += async (s, e) => await CheckForLauncherUpdateAsync(true);
            _pnlHeader.Resize += (s, e) =>
            {
                _btnCheckUpdate.Location = new Point(Math.Max(520, _pnlHeader.ClientSize.Width - _btnCheckUpdate.Width - 20), 20);
            };

            _pnlHeader.Controls.AddRange(new Control[] { _picLogo, _lblTitle, _lblVersion, _lblSubtitle, _btnCheckUpdate });

            // ==========================================
            // NETWORK BANNER PANEL
            // ==========================================
            _pnlNetwork = new Panel
            {
                Dock = DockStyle.Top,
                Height = 62,
                BackColor = Color.FromArgb(238, 242, 255), // indigo-50
                Padding = new Padding(20, 10, 20, 10)
            };

            _lblLanInfo = new Label
            {
                Text = "🌐 RÉSEAU LOCAL (LAN) DÉTECTÉ :",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(49, 46, 129), // indigo-900
                AutoSize = true,
                Location = new Point(20, 12)
            };

            _lblApiUrl = new Label
            {
                Text = "API Backend : http://127.0.0.1:3000",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(67, 56, 202), // indigo-700
                AutoSize = true,
                Location = new Point(20, 32)
            };

            _btnCopyApi = new Button
            {
                Text = "📋 Copier API",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                Size = new Size(100, 26),
                Location = new Point(330, 28),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand
            };
            _btnCopyApi.FlatAppearance.BorderColor = Color.FromArgb(199, 210, 254);
            _btnCopyApi.Click += (s, e) => CopyToClipboard($"http://{_localIp}:3000", "URL API Backend");

            _lblWebUrl = new Label
            {
                Text = "Accès Web : http://127.0.0.1:5173",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(15, 118, 110), // teal-700
                AutoSize = true,
                Location = new Point(470, 32)
            };

            _btnCopyWeb = new Button
            {
                Text = "📋 Copier Web",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                Size = new Size(105, 26),
                Location = new Point(760, 28),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand
            };
            _btnCopyWeb.FlatAppearance.BorderColor = Color.FromArgb(153, 246, 228);
            _btnCopyWeb.Click += (s, e) => CopyToClipboard($"http://{_localIp}:5173", "URL Web Client");

            _pnlNetwork.Controls.AddRange(new Control[] {
                _lblLanInfo, _lblApiUrl, _btnCopyApi, _lblWebUrl, _btnCopyWeb
            });

            // ==========================================
            // ACTION PANELS (SERVER + CLIENT + TOOLS)
            // ==========================================
            Panel pnlActionGrid = new Panel
            {
                Dock = DockStyle.Top,
                Height = 158,
                BackColor = Color.FromArgb(248, 250, 252),
                Padding = new Padding(16, 8, 16, 8)
            };

            // Group 1: Serveur Backend
            _grpServer = new GroupBox
            {
                Text = " 🖥️ SERVEUR BACKEND (API & BASE DE DONNÉES) ",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                Size = new Size(380, 140),
                Location = new Point(16, 6)
            };

            _lblServerBadge = new Label
            {
                Text = "● SERVEUR ARRÊTÉ",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(220, 38, 38),
                BackColor = Color.FromArgb(254, 226, 226),
                AutoSize = false,
                Size = new Size(180, 28),
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(16, 26)
            };

            _lblServerDetails = new Label
            {
                Text = "Port 3000 libre. Prêt à démarrer.",
                Font = new Font("Segoe UI", 8f, FontStyle.Regular),
                ForeColor = Color.FromArgb(100, 116, 139),
                AutoSize = true,
                Location = new Point(16, 58)
            };

            _btnStartServer = new Button
            {
                Text = "▶ DÉMARRER",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(16, 185, 129), // emerald-500
                FlatStyle = FlatStyle.Flat,
                Size = new Size(130, 42),
                Location = new Point(16, 84),
                Cursor = Cursors.Hand
            };
            _btnStartServer.FlatAppearance.BorderSize = 0;
            _btnStartServer.Click += async (s, e) => await StartServerAsync();

            _btnStopServer = new Button
            {
                Text = "⏹ ARRÊTER",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(239, 68, 68), // red-500
                FlatStyle = FlatStyle.Flat,
                Size = new Size(100, 42),
                Location = new Point(152, 84),
                Enabled = false,
                Cursor = Cursors.Hand
            };
            _btnStopServer.FlatAppearance.BorderSize = 0;
            _btnStopServer.Click += (s, e) => StopServer();

            _btnRestartServer = new Button
            {
                Text = "🔄",
                Font = new Font("Segoe UI", 11f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                BackColor = Color.FromArgb(226, 232, 240),
                FlatStyle = FlatStyle.Flat,
                Size = new Size(45, 42),
                Location = new Point(258, 84),
                Enabled = false,
                Cursor = Cursors.Hand
            };
            _btnRestartServer.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnRestartServer.Click += async (s, e) => { StopServer(); await Task.Delay(1000); await StartServerAsync(); };

            _grpServer.Controls.AddRange(new Control[] {
                _lblServerBadge, _lblServerDetails, _btnStartServer, _btnStopServer, _btnRestartServer
            });

            // Group 2: Client Application
            _grpClient = new GroupBox
            {
                Text = " 💻 APPLICATION CLIENT (FRONTEND) ",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                Size = new Size(310, 140),
                Location = new Point(406, 6)
            };

            _btnLaunchDesktop = new Button
            {
                Text = "🚀 Lancer App Bureau",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(79, 70, 229), // indigo-600
                FlatStyle = FlatStyle.Flat,
                Size = new Size(270, 38),
                Location = new Point(20, 26),
                Cursor = Cursors.Hand
            };
            _btnLaunchDesktop.FlatAppearance.BorderSize = 0;
            _btnLaunchDesktop.Click += (s, e) => LaunchDesktopClient();

            _btnLaunchWeb = new Button
            {
                Text = "🌐 Ouvrir Client Web",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(15, 118, 110),
                BackColor = Color.FromArgb(240, 253, 250),
                FlatStyle = FlatStyle.Flat,
                Size = new Size(180, 36),
                Location = new Point(20, 70),
                Cursor = Cursors.Hand
            };
            _btnLaunchWeb.FlatAppearance.BorderColor = Color.FromArgb(153, 246, 228);
            _btnLaunchWeb.Click += async (s, e) => await StartWebClientAsync();

            _btnStopWeb = new Button
            {
                Text = "⏹ Web",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(220, 38, 38),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(82, 36),
                Location = new Point(208, 70),
                Cursor = Cursors.Hand
            };
            _btnStopWeb.FlatAppearance.BorderColor = Color.FromArgb(254, 202, 202);
            _btnStopWeb.Click += (s, e) => StopWebClient();

            _grpClient.Controls.AddRange(new Control[] {
                _btnLaunchDesktop, _btnLaunchWeb, _btnStopWeb
            });

            // Group 3: Outils & Pare-feu
            _grpTools = new GroupBox
            {
                Text = " 🛠️ MAINTENANCE ",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                Size = new Size(204, 140),
                Location = new Point(726, 6)
            };

            _btnFirewall = new Button
            {
                Text = "🛡️ Ouvrir Pare-Feu",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(30, 41, 59),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(170, 34),
                Location = new Point(16, 24),
                Cursor = Cursors.Hand
            };
            _btnFirewall.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnFirewall.Click += (s, e) => ConfigureFirewallPorts();

            _btnInstallDeps = new Button
            {
                Text = "📦 Installer Dépendances",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(30, 41, 59),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(170, 34),
                Location = new Point(16, 62),
                Cursor = Cursors.Hand
            };
            _btnInstallDeps.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnInstallDeps.Click += async (s, e) => await AutoInstallAllDependenciesAsync(true);

            _btnPingTest = new Button
            {
                Text = "🔍 Tester API (Ping)",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(30, 41, 59),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(170, 30),
                Location = new Point(16, 100),
                Cursor = Cursors.Hand
            };
            _btnPingTest.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnPingTest.Click += async (s, e) => await TestApiPingAsync();

            _grpTools.Controls.AddRange(new Control[] {
                _btnFirewall, _btnInstallDeps, _btnPingTest
            });

            pnlActionGrid.Controls.AddRange(new Control[] {
                _grpServer, _grpClient, _grpTools
            });

            // ==========================================
            // LOG CONSOLE HEADER
            // ==========================================
            _pnlLogHeader = new Panel
            {
                Dock = DockStyle.Top,
                Height = 36,
                BackColor = Color.FromArgb(30, 41, 59), // slate-800
                Padding = new Padding(16, 6, 16, 6)
            };

            _lblLogTitle = new Label
            {
                Text = "CONSOLE DES LOGS EN TEMPS RÉEL :",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(203, 213, 225),
                AutoSize = true,
                Location = new Point(16, 9)
            };

            _chkAutoScroll = new CheckBox
            {
                Text = "Défilement auto",
                Checked = true,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(203, 213, 225),
                AutoSize = true,
                Location = new Point(740, 8),
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };

            _btnClearLogs = new Button
            {
                Text = "Effacer",
                Font = new Font("Segoe UI", 8f, FontStyle.Regular),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(51, 65, 85),
                FlatStyle = FlatStyle.Flat,
                Size = new Size(70, 24),
                Location = new Point(865, 6),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Cursor = Cursors.Hand
            };
            _btnClearLogs.FlatAppearance.BorderSize = 0;
            _btnClearLogs.Click += (s, e) => _rtbLogs.Clear();

            _pnlLogHeader.Controls.AddRange(new Control[] {
                _lblLogTitle, _chkAutoScroll, _btnClearLogs
            });

            // ==========================================
            // LOG CONSOLE RICHTEXTBOX
            // ==========================================
            _rtbLogs = new RichTextBox
            {
                Dock = DockStyle.Fill,
                BackColor = Color.FromArgb(15, 23, 42), // slate-900
                ForeColor = Color.FromArgb(226, 232, 240), // slate-200
                Font = new Font("Consolas", 9.5f, FontStyle.Regular),
                ReadOnly = true,
                BorderStyle = BorderStyle.None,
                ScrollBars = RichTextBoxScrollBars.Vertical,
                WordWrap = true
            };

            // Status Strip
            _statusStrip = new StatusStrip { BackColor = Color.FromArgb(241, 245, 249) };
            _statusLabel = new ToolStripStatusLabel
            {
                Text = "Prêt. Cliquez sur 'DÉMARRER' pour lancer le serveur backend.",
                ForeColor = Color.FromArgb(71, 85, 105)
            };
            _statusStrip.Items.Add(_statusLabel);

            // Assemble Form
            this.Controls.Add(_rtbLogs);
            this.Controls.Add(_pnlLogHeader);
            this.Controls.Add(pnlActionGrid);
            this.Controls.Add(_pnlNetwork);
            this.Controls.Add(_pnlHeader);
            this.Controls.Add(_statusStrip);

            this.FormClosing += Form1_FormClosing;
        }

        private void InitializeLauncher()
        {
            _rootDir = FindProjectRootDirectory();
            _backendDir = Path.Combine(_rootDir, "backend");
            _localIp = DetectBestLanIp();
            _serverPort = DetectBackendPort();

            // Refresh UI with auto-detected IP and Port
            _lblApiUrl.Text = $"API Backend : http://{_localIp}:{_serverPort}";
            _lblWebUrl.Text = $"Accès Web : http://{_localIp}:5173";

            Log("================================================================");
            Log("  DJERBA RENT A CAR - LANCEUR & GESTIONNAIRE SERVEUR");
            Log("================================================================");
            Log($"Dossier Projet   : {_rootDir}");
            Log($"Dossier Backend  : {_backendDir}");
            Log($"Adresse IP LAN   : {_localIp}");
            Log($"Port Serveur     : {_serverPort}");

            // Automatically synchronize LAN IP into frontend configuration files
            SyncLanIpConfiguration(_localIp, _serverPort);

            // Configure health monitoring timer
            _healthTimer.Interval = 2500;
            _healthTimer.Tick += async (s, e) => await CheckServerHealthAsync();

            // Check if backend port is already running
            if (IsPortOccupied(_serverPort))
            {
                Log($"[INFO] Un serveur backend est déjà en cours d'exécution sur le port {_serverPort}.");
                SetServerState(ServerState.Running, $"En ligne sur le port {_serverPort}");
                _healthTimer.Start();
            }
            else
            {
                SetServerState(ServerState.Stopped, "Prêt à démarrer");
            }

            // Check for launcher updates silently in background
            _ = Task.Run(async () =>
            {
                await Task.Delay(3000);
                await CheckForLauncherUpdateAsync(false);
            });
        }

        private int DetectBackendPort()
        {
            try
            {
                string envFile = Path.Combine(_backendDir, ".env");
                if (File.Exists(envFile))
                {
                    foreach (var line in File.ReadAllLines(envFile))
                    {
                        var trimmed = line.Trim();
                        if (trimmed.StartsWith("PORT=") || trimmed.StartsWith("PORT ="))
                        {
                            var val = trimmed.Split('=')[1].Trim().Trim('"', '\'');
                            if (int.TryParse(val, out int p) && p > 0 && p < 65536) return p;
                        }
                    }
                }
            }
            catch { }

            foreach (int p in new[] { 3000, 3001, 3002, 4000 })
            {
                if (IsPortOccupied(p)) return p;
            }

            return 3000;
        }

        private void SyncLanIpConfiguration(string ip, int port)
        {
            try
            {
                string json = $"{{\n  \"lanIp\": \"{ip}\",\n  \"port\": {port},\n  \"apiUrl\": \"http://{ip}:{port}\",\n  \"webUrl\": \"http://{ip}:5173\",\n  \"updatedAt\": \"{DateTime.UtcNow:O}\"\n}}";

                // 1. frontend/public/server-config.json
                string fePublic = Path.Combine(_rootDir, "frontend", "public", "server-config.json");
                Directory.CreateDirectory(Path.GetDirectoryName(fePublic)!);
                File.WriteAllText(fePublic, json);

                // 2. frontend/dist/server-config.json (if built)
                string feDist = Path.Combine(_rootDir, "frontend", "dist", "server-config.json");
                if (Directory.Exists(Path.GetDirectoryName(feDist)!))
                {
                    File.WriteAllText(feDist, json);
                }

                // 3. backend/public/server-config.json
                string bePublic = Path.Combine(_backendDir, "public", "server-config.json");
                Directory.CreateDirectory(Path.GetDirectoryName(bePublic)!);
                File.WriteAllText(bePublic, json);

                // 4. frontend/.env.local (takes precedence in Vite)
                string feEnvLocal = Path.Combine(_rootDir, "frontend", ".env.local");
                File.WriteAllText(feEnvLocal, $"VITE_API_URL=http://{ip}:{port}\n");

                Log($"✓ Configuration IP & Port ({port}) synchronisée : http://{ip}:{port}");
            }
            catch (Exception ex)
            {
                Log($"[INFO] Synchronisation config IP : {ex.Message}");
            }
        }

        private void SetServerState(ServerState state, string details)
        {
            _serverState = state;
            _lblServerDetails.Text = details;
            _statusLabel.Text = details;

            switch (state)
            {
                case ServerState.Stopped:
                    _lblServerBadge.Text = "● SERVEUR ARRÊTÉ";
                    _lblServerBadge.ForeColor = Color.FromArgb(220, 38, 38);
                    _lblServerBadge.BackColor = Color.FromArgb(254, 226, 226);
                    _btnStartServer.Enabled = true;
                    _btnStopServer.Enabled = false;
                    _btnRestartServer.Enabled = false;
                    _healthTimer.Stop();
                    break;

                case ServerState.Starting:
                    _lblServerBadge.Text = "● DÉMARRAGE...";
                    _lblServerBadge.ForeColor = Color.FromArgb(217, 119, 6);
                    _lblServerBadge.BackColor = Color.FromArgb(254, 243, 199);
                    _btnStartServer.Enabled = false;
                    _btnStopServer.Enabled = true;
                    _btnRestartServer.Enabled = false;
                    break;

                case ServerState.Running:
                    _lblServerBadge.Text = "● SERVEUR EN LIGNE";
                    _lblServerBadge.ForeColor = Color.FromArgb(22, 163, 74);
                    _lblServerBadge.BackColor = Color.FromArgb(220, 252, 231);
                    _btnStartServer.Enabled = false;
                    _btnStopServer.Enabled = true;
                    _btnRestartServer.Enabled = true;
                    _healthTimer.Start();
                    break;

                case ServerState.Stopping:
                    _lblServerBadge.Text = "● ARRÊT EN COURS...";
                    _lblServerBadge.ForeColor = Color.FromArgb(100, 116, 139);
                    _lblServerBadge.BackColor = Color.FromArgb(241, 245, 249);
                    _btnStartServer.Enabled = false;
                    _btnStopServer.Enabled = false;
                    _btnRestartServer.Enabled = false;
                    break;
            }
        }

        private async Task StartServerAsync()
        {
            if (_serverState == ServerState.Running || _serverState == ServerState.Starting) return;

            SetServerState(ServerState.Starting, "Vérification des dépendances...");
            Log("================================================================");
            Log("🚀 DÉMARRAGE DU SERVEUR BACKEND");
            Log("================================================================");

            // Step 1: Detect Node.js
            string? nodePath = FindNodeExecutable();
            if (string.IsNullOrEmpty(nodePath))
            {
                Log("[ERREUR] Node.js est introuvable sur cet ordinateur !");
                var res = MessageBox.Show(
                    "Node.js est obligatoire pour faire fonctionner le serveur backend.\n\n" +
                    "Voulez-vous ouvrir la page officielle de téléchargement de Node.js (https://nodejs.org) ?",
                    "Node.js Manquant",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Warning
                );
                if (res == DialogResult.Yes)
                {
                    OpenBrowserUrl("https://nodejs.org/en/download");
                }
                SetServerState(ServerState.Stopped, "Node.js manquant");
                return;
            }

            // Step 2: Auto-install any missing dependencies and build artifacts
            bool depsReady = await AutoInstallAllDependenciesAsync(false);
            if (!depsReady)
            {
                SetServerState(ServerState.Stopped, "Échec de l'installation des dépendances");
                return;
            }

            // Step 3: Refresh and sync LAN IP and Port
            _localIp = DetectBestLanIp();
            _serverPort = DetectBackendPort();
            SyncLanIpConfiguration(_localIp, _serverPort);

            // Step 4: Free port if blocked
            if (IsPortOccupied(_serverPort))
            {
                Log($"[NETTOYAGE] Libération du port {_serverPort}...");
                KillProcessesOnPort(_serverPort);
                await Task.Delay(1000);
            }

            // Step 5: Launch node dist/main.js
            SetServerState(ServerState.Starting, $"Lancement du serveur sur le port {_serverPort}...");
            Log($"[LANCEMENT] node dist/main.js (Port {_serverPort})");

            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = nodePath,
                    Arguments = "dist/main.js",
                    WorkingDirectory = _backendDir,
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true,
                    StandardOutputEncoding = Encoding.UTF8,
                    StandardErrorEncoding = Encoding.UTF8
                };

                _serverProcess = new Process { StartInfo = psi, EnableRaisingEvents = true };

                _serverProcess.OutputDataReceived += (s, args) =>
                {
                    if (args.Data != null)
                    {
                        Log(args.Data);
                        if (args.Data.Contains("Nest application successfully started") ||
                            args.Data.Contains("Starting Nest application") ||
                            args.Data.Contains("Listening on"))
                        {
                            this.BeginInvoke(new Action(() => {
                                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:{_serverPort}");
                            }));
                        }
                    }
                };

                _serverProcess.ErrorDataReceived += (s, args) =>
                {
                    if (args.Data != null) Log($"[STDERR] {args.Data}");
                };

                _serverProcess.Exited += (s, args) =>
                {
                    this.BeginInvoke(new Action(() =>
                    {
                        Log("[SERVEUR] Le processus s'est arrêté.");
                        SetServerState(ServerState.Stopped, "Serveur arrêté");
                        _serverProcess = null;
                    }));
                };

                _serverProcess.Start();
                _serverProcess.BeginOutputReadLine();
                _serverProcess.BeginErrorReadLine();

                // Health ping loop for up to 15 seconds
                _ = Task.Run(async () =>
                {
                    for (int i = 0; i < 15; i++)
                    {
                        await Task.Delay(1000);
                        if (await PingServerAsync())
                        {
                            this.BeginInvoke(new Action(() =>
                            {
                                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:{_serverPort}");
                                Log("================================================================");
                                Log($"🟢 SERVEUR OPÉRATIONNEL : http://{_localIp}:{_serverPort}");
                                Log("================================================================");
                            }));
                            break;
                        }
                    }
                });
            }
            catch (Exception ex)
            {
                Log($"[ERREUR DÉMARRAGE] {ex.Message}");
                SetServerState(ServerState.Stopped, $"Erreur : {ex.Message}");
            }
        }

        private void StopServer()
        {
            SetServerState(ServerState.Stopping, "Arrêt du serveur...");
            Log("[ARRÊT] Arrêt du serveur backend demandé...");

            try
            {
                if (_serverProcess != null && !_serverProcess.HasExited)
                {
                    KillProcessTree(_serverProcess.Id);
                    _serverProcess = null;
                }
            }
            catch { }

            KillProcessesOnPort(_serverPort);
            if (_serverPort != 3000) KillProcessesOnPort(3000);
            SetServerState(ServerState.Stopped, "Serveur arrêté");
            Log("✓ Serveur arrêté.");
        }

        private async Task<bool> AutoInstallAllDependenciesAsync(bool forceReinstall)
        {
            Log("[VÉRIFICATION] Contrôle des dépendances et de l'environnement...");

            // 0. Ensure backend/package.json exists; if missing, auto-download from GitHub
            string bePackageJson = Path.Combine(_backendDir, "package.json");
            if (!File.Exists(bePackageJson))
            {
                Log("================================================================");
                Log("📥 TÉLÉCHARGEMENT DU SERVEUR BACKEND DEPUIS GITHUB...");
                Log("================================================================");
                bool downloaded = await DownloadProjectFromGitHubAsync();
                if (!downloaded || !File.Exists(bePackageJson))
                {
                    Log("[ERREUR] Impossible de télécharger les fichiers du serveur backend.");
                    return false;
                }
                Log("✓ Fichiers du serveur backend installés dans : " + _rootDir);
            }

            // 1. Check .env
            string envFile = Path.Combine(_backendDir, ".env");
            string envExample = Path.Combine(_backendDir, ".env.example");
            if (!File.Exists(envFile) && File.Exists(envExample))
            {
                Log("[CONFIG] Création automatique de .env...");
                try { File.Copy(envExample, envFile); Log("✓ Fichier .env créé."); } catch { }
            }

            // 2. Check backend/node_modules
            string beModules = Path.Combine(_backendDir, "node_modules");
            if (!Directory.Exists(beModules) || forceReinstall)
            {
                Log("================================================================");
                Log("📦 INSTALLATION DES DÉPENDANCES BACKEND (npm install)");
                Log("================================================================");
                bool ok = await RunNpmAsync("install", _backendDir);
                if (!ok)
                {
                    Log("[ERREUR] Échec de 'npm install' dans le dossier backend.");
                    return false;
                }
                Log("✓ Dépendances backend installées.");
            }

            // 3. Check backend/dist/main.js
            string beDistMain = Path.Combine(_backendDir, "dist", "main.js");
            if (!File.Exists(beDistMain) || forceReinstall)
            {
                Log("🔨 Compilation du backend (npm run build)...");
                bool ok = await RunNpmAsync("run build", _backendDir);
                if (!ok || !File.Exists(beDistMain))
                {
                    Log("[ERREUR] Échec de la compilation du backend.");
                    return false;
                }
                Log("✓ Backend compilé avec succès.");
            }

            return true;
        }

        private void LaunchDesktopClient()
        {
            string[] candidates = new[]
            {
                Path.Combine(_rootDir, "frontend", "release", "win-unpacked", "DJERBA RENT A CAR - Local App Hosted.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "djerba-rent-a-car", "DJERBA RENT A CAR - Local App Hosted.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "djerba-rent-a-car-local", "DJERBA RENT A CAR - Local App Hosted.exe")
            };

            foreach (var p in candidates)
            {
                if (File.Exists(p))
                {
                    Log($"[CLIENT BUREAU] Lancement de l'application : {p}");
                    try
                    {
                        Process.Start(new ProcessStartInfo { FileName = p, UseShellExecute = true });
                        return;
                    }
                    catch (Exception ex)
                    {
                        Log($"[ERREUR CLIENT] {ex.Message}");
                    }
                }
            }

            Log("[INFO] Application bureau compilée introuvable, ouverture dans le navigateur web...");
            _ = StartWebClientAsync();
        }

        private async Task StartWebClientAsync()
        {
            if (IsPortOccupied(5173))
            {
                Log("[WEB] Le client web tourne déjà sur le port 5173. Ouverture du navigateur...");
                OpenBrowserUrl($"http://{_localIp}:5173");
                return;
            }

            string feDir = Path.Combine(_rootDir, "frontend");
            string feDist = Path.Combine(feDir, "dist", "index.html");

            // Check if frontend is built
            if (!File.Exists(feDist))
            {
                Log("[WEB] Le dossier frontend/dist est absent. Installation et compilation...");
                string feModules = Path.Combine(feDir, "node_modules");
                if (!Directory.Exists(feModules))
                {
                    await RunNpmAsync("install", feDir);
                }
                await RunNpmAsync("run build", feDir);
            }

            Log("[WEB] Démarrage du serveur web Vite (port 5173)...");
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "npx.cmd",
                    Arguments = "vite preview --host 0.0.0.0 --port 5173",
                    WorkingDirectory = feDir,
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true
                };

                _webPreviewProcess = new Process { StartInfo = psi, EnableRaisingEvents = true };
                _webPreviewProcess.OutputDataReceived += (s, e) => { if (e.Data != null) Log($"[WEB] {e.Data}"); };
                _webPreviewProcess.ErrorDataReceived += (s, e) => { if (e.Data != null) Log($"[WEB] {e.Data}"); };
                _webPreviewProcess.Start();
                _webPreviewProcess.BeginOutputReadLine();
                _webPreviewProcess.BeginErrorReadLine();

                await Task.Delay(2000);
                OpenBrowserUrl($"http://{_localIp}:5173");
            }
            catch (Exception ex)
            {
                Log($"[ERREUR WEB] {ex.Message}");
            }
        }

        private void StopWebClient()
        {
            try
            {
                if (_webPreviewProcess != null && !_webPreviewProcess.HasExited)
                {
                    KillProcessTree(_webPreviewProcess.Id);
                    _webPreviewProcess = null;
                }
            }
            catch { }

            KillProcessesOnPort(5173);
            Log("✓ Serveur Web arrêté.");
        }

        private void ConfigureFirewallPorts()
        {
            try
            {
                string script = 
                    "powershell -NoProfile -Command \"" +
                    "Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private; " +
                    "netsh advfirewall firewall add rule name='RentACar Backend (Port 3000)' dir=in action=allow protocol=TCP localport=3000; " +
                    "netsh advfirewall firewall add rule name='RentACar Web (Port 5173)' dir=in action=allow protocol=TCP localport=5173" +
                    "\"";

                var psi = new ProcessStartInfo
                {
                    FileName = "cmd.exe",
                    Arguments = $"/c {script}",
                    UseShellExecute = true,
                    Verb = "runas"
                };
                Process.Start(psi);
                Log("[PARE-FEU] Règles d'autorisation des ports 3000 et 5173 exécutées avec droits administrateur.");
            }
            catch (Exception ex)
            {
                Log($"[ERREUR PARE-FEU] {ex.Message}");
            }
        }

        private async Task TestApiPingAsync()
        {
            Log("[TEST] Test de l'API Backend sur /ping...");
            bool ok = await PingServerAsync();
            if (ok)
            {
                Log($"✓ SUCCÈS : L'API répond parfaitement sur http://{_localIp}:3000/ping");
                MessageBox.Show($"Connexion réussie !\nL'API Backend répond sur http://{_localIp}:3000", "Test Réussi", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            else
            {
                Log($"✗ ÉCHEC : L'API ne répond pas sur http://{_localIp}:3000/ping");
                MessageBox.Show($"Le serveur ne répond pas sur http://{_localIp}:3000.\nAssurez-vous qu'il est bien démarré.", "Test Échoué", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void CopyToClipboard(string text, string label)
        {
            Clipboard.SetText(text);
            _statusLabel.Text = $"{label} copiée : {text}";
            MessageBox.Show($"Adresse copiée dans le presse-papier :\n{text}", label, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        private void OpenBrowserUrl(string url)
        {
            try { Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true }); } catch { }
        }

        private async Task CheckServerHealthAsync()
        {
            bool ok = await PingServerAsync();
            if (ok && _serverState != ServerState.Running)
            {
                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:{_serverPort}");
            }
            else if (!ok && _serverState == ServerState.Running)
            {
                SetServerState(ServerState.Starting, "En attente de réponse...");
            }
        }

        private async Task<bool> PingServerAsync()
        {
            try
            {
                var resp = await _httpClient.GetAsync($"http://127.0.0.1:{_serverPort}/ping");
                return resp.IsSuccessStatusCode;
            }
            catch { return false; }
        }

        private async Task<bool> RunNpmAsync(string npmArguments, string workingDir)
        {
            string? nodePath = FindNodeExecutable();
            if (!string.IsNullOrEmpty(nodePath))
            {
                string? nodeDir = Path.GetDirectoryName(nodePath);
                if (!string.IsNullOrEmpty(nodeDir))
                {
                    string npmCli = Path.Combine(nodeDir, "node_modules", "npm", "bin", "npm-cli.js");
                    if (File.Exists(npmCli))
                    {
                        return await RunProcessWithLogsAsync(nodePath, $"\"{npmCli}\" {npmArguments}", workingDir);
                    }
                    string npmCmd = Path.Combine(nodeDir, "npm.cmd");
                    if (File.Exists(npmCmd))
                    {
                        return await RunProcessWithLogsAsync("cmd.exe", $"/c \"\"{npmCmd}\" {npmArguments}\"", workingDir);
                    }
                }
            }
            return await RunProcessWithLogsAsync("cmd.exe", $"/c npm {npmArguments}", workingDir);
        }

        private async Task<bool> RunProcessWithLogsAsync(string command, string arguments, string workingDir)
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = command,
                    Arguments = arguments,
                    WorkingDirectory = workingDir,
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true
                };

                using var proc = new Process { StartInfo = psi };
                proc.OutputDataReceived += (s, e) => { if (e.Data != null) Log(e.Data); };
                proc.ErrorDataReceived += (s, e) => { if (e.Data != null) Log(e.Data); };

                proc.Start();
                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();

                await proc.WaitForExitAsync();
                return proc.ExitCode == 0;
            }
            catch (Exception ex)
            {
                Log($"[ERREUR COMMANDE] {ex.Message}");
                return false;
            }
        }

        private string DetectBestLanIp()
        {
            // Priority 1: Enumerate physical Wi-Fi / Ethernet interfaces with active gateways (prefer 192.168.1.x)
            try
            {
                var candidateIps = new List<string>();

                foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

                    string desc = (ni.Description + " " + ni.Name).ToLowerInvariant();
                    if (desc.Contains("virtual") || desc.Contains("pseudo") || desc.Contains("wsl") || 
                        desc.Contains("vbox") || desc.Contains("vmware") || desc.Contains("hyper-v") || 
                        desc.Contains("vethernet") || desc.Contains("docker") || desc.Contains("tailscale") || 
                        desc.Contains("wireguard"))
                        continue;

                    var props = ni.GetIPProperties();
                    if (props.GatewayAddresses.Count == 0) continue;

                    foreach (var addr in props.UnicastAddresses)
                    {
                        if (addr.Address.AddressFamily == AddressFamily.InterNetwork)
                        {
                            string ip = addr.Address.ToString();
                            if (ip.StartsWith("127.") || ip.StartsWith("169.254.")) continue;
                            
                            // Top priority: 192.168.1.x standard LAN
                            if (ip.StartsWith("192.168.1.")) return ip;
                            candidateIps.Add(ip);
                        }
                    }
                }

                if (candidateIps.Count > 0)
                {
                    var lan192 = candidateIps.FirstOrDefault(x => x.StartsWith("192.168."));
                    if (lan192 != null) return lan192;
                    var lan10 = candidateIps.FirstOrDefault(x => x.StartsWith("10."));
                    if (lan10 != null) return lan10;
                    return candidateIps[0];
                }
            }
            catch { }

            // Priority 2: Connect UDP socket towards Google DNS
            try
            {
                using Socket socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, 0);
                socket.Connect("8.8.8.8", 65530);
                if (socket.LocalEndPoint is IPEndPoint endPoint)
                {
                    string ip = endPoint.Address.ToString();
                    if (!ip.StartsWith("127.") && !ip.StartsWith("169.254.")) return ip;
                }
            }
            catch { }

            return "192.168.1.172";
        }

        private async Task<bool> DownloadProjectFromGitHubAsync()
        {
            const string zipUrl = "https://github.com/YahyaElBaw/RentACarApp/archive/refs/heads/master.zip";
            string tempZip = Path.Combine(Path.GetTempPath(), "rentcarapp_master.zip");
            string tempExtract = Path.Combine(Path.GetTempPath(), "rentcarapp_extract");

            try
            {
                Directory.CreateDirectory(_rootDir);
                if (File.Exists(tempZip)) File.Delete(tempZip);
                if (Directory.Exists(tempExtract)) Directory.Delete(tempExtract, true);

                using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(3) })
                {
                    client.DefaultRequestHeaders.Add("User-Agent", "DjerbaRentACar-ServerManager");
                    byte[] bytes = await client.GetByteArrayAsync(zipUrl);
                    await File.WriteAllBytesAsync(tempZip, bytes);
                }

                Log("[EXTRACTION] Extraction des fichiers du projet...");
                ZipFile.ExtractToDirectory(tempZip, tempExtract, true);

                string? extractedRoot = Directory.GetDirectories(tempExtract).FirstOrDefault();
                if (string.IsNullOrEmpty(extractedRoot)) return false;

                foreach (string folder in new[] { "backend", "frontend" })
                {
                    string src = Path.Combine(extractedRoot, folder);
                    string dst = Path.Combine(_rootDir, folder);
                    if (Directory.Exists(src))
                    {
                        CopyDirectoryRecursive(src, dst);
                    }
                }

                try { File.Delete(tempZip); } catch { }
                try { Directory.Delete(tempExtract, true); } catch { }
                return true;
            }
            catch (Exception ex)
            {
                Log($"[ERREUR TÉLÉCHARGEMENT] {ex.Message}");
                return false;
            }
        }

        private static void CopyDirectoryRecursive(string sourceDir, string destDir)
        {
            Directory.CreateDirectory(destDir);
            foreach (string file in Directory.GetFiles(sourceDir))
            {
                string destFile = Path.Combine(destDir, Path.GetFileName(file));
                // Do not overwrite an existing .env configuration
                if (Path.GetFileName(file).Equals(".env", StringComparison.OrdinalIgnoreCase) && File.Exists(destFile))
                    continue;
                File.Copy(file, destFile, true);
            }
            foreach (string subDir in Directory.GetDirectories(sourceDir))
            {
                string name = Path.GetFileName(subDir);
                if (name == "node_modules" || name == ".git") continue;
                CopyDirectoryRecursive(subDir, Path.Combine(destDir, name));
            }
        }

        private string FindProjectRootDirectory()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string localAppData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DjerbaRentACar");
            string[] candidates = new[]
            {
                baseDir,
                Path.Combine(baseDir, ".."),
                Path.Combine(baseDir, "..", ".."),
                Path.Combine(baseDir, "..", "..", ".."),
                Path.Combine(baseDir, "..", "..", "..", ".."),
                Directory.GetCurrentDirectory(),
                localAppData,
                @"D:\Projects\RentCarApp",
                @"C:\Projects\RentCarApp",
                @"C:\RentCarApp",
                @"D:\RentCarApp"
            };

            foreach (var c in candidates)
            {
                try
                {
                    string full = Path.GetFullPath(c);
                    if (File.Exists(Path.Combine(full, "backend", "package.json")))
                    {
                        return full;
                    }
                }
                catch { }
            }

            // Fallback to LocalApplicationData\DjerbaRentACar so standalone Setup installs cleanly
            Directory.CreateDirectory(localAppData);
            return localAppData;
        }

        private string? FindNodeExecutable()
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "where",
                    Arguments = "node",
                    RedirectStandardOutput = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using var p = Process.Start(psi);
                if (p != null)
                {
                    string output = p.StandardOutput.ReadToEnd();
                    p.WaitForExit();
                    if (!string.IsNullOrWhiteSpace(output))
                    {
                        string first = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)[0].Trim();
                        if (File.Exists(first)) return first;
                    }
                }
            }
            catch { }

            string[] common = new[]
            {
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"npm\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\node\node.exe")
            };

            foreach (var p in common) { if (File.Exists(p)) return p; }
            return null;
        }

        private bool IsPortOccupied(int port)
        {
            try
            {
                var ipProps = IPGlobalProperties.GetIPGlobalProperties();
                foreach (var ep in ipProps.GetActiveTcpListeners())
                {
                    if (ep.Port == port) return true;
                }
            }
            catch { }
            return false;
        }

        private void KillProcessesOnPort(int port)
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "powershell",
                    Arguments = $"-NoProfile -Command \"Get-NetTCPConnection -LocalPort {port} -ErrorAction SilentlyContinue | ForEach-Object {{ Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }}\"",
                    CreateNoWindow = true,
                    UseShellExecute = false
                };
                using var p = Process.Start(psi);
                p?.WaitForExit(3000);
            }
            catch { }
        }

        private void KillProcessTree(int pid)
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "taskkill",
                    Arguments = $"/PID {pid} /T /F",
                    CreateNoWindow = true,
                    UseShellExecute = false
                };
                using var p = Process.Start(psi);
                p?.WaitForExit(3000);
            }
            catch { }
        }

        private void Log(string message)
        {
            if (this.IsDisposed) return;
            if (_rtbLogs.InvokeRequired)
            {
                this.BeginInvoke(new Action(() => Log(message)));
                return;
            }

            string ts = DateTime.Now.ToString("HH:mm:ss");
            _rtbLogs.AppendText($"[{ts}] {message}\n");

            if (_chkAutoScroll.Checked)
            {
                _rtbLogs.SelectionStart = _rtbLogs.Text.Length;
                _rtbLogs.ScrollToCaret();
            }
        }

        private void Form1_FormClosing(object? sender, FormClosingEventArgs e)
        {
            if (_serverState == ServerState.Running || _serverProcess != null || _webPreviewProcess != null)
            {
                var res = MessageBox.Show(
                    "Le serveur backend ou le client web est toujours en cours d'exécution.\n\nVoulez-vous tout arrêter avant de quitter l'application ?",
                    "Fermeture",
                    MessageBoxButtons.YesNoCancel,
                    MessageBoxIcon.Question
                );

                if (res == DialogResult.Cancel)
                {
                    e.Cancel = true;
                    return;
                }

                if (res == DialogResult.Yes)
                {
                    StopServer();
                    StopWebClient();
                }
            }
        }

        private async Task CheckForLauncherUpdateAsync(bool manual)
        {
            const string releaseApiUrl = "https://api.github.com/repos/YahyaElBaw/RentACarApp/releases/latest";

            try
            {
                if (manual)
                {
                    this.BeginInvoke(new Action(() =>
                    {
                        _btnCheckUpdate.Enabled = false;
                        _btnCheckUpdate.Text = "⏳ Vérif...";
                    }));
                }

                using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
                client.DefaultRequestHeaders.Add("User-Agent", "DjerbaRentACar-ServerManager");

                var resp = await client.GetAsync(releaseApiUrl);
                if (!resp.IsSuccessStatusCode)
                {
                    if (manual)
                    {
                        this.BeginInvoke(new Action(() =>
                            MessageBox.Show(
                                $"Impossible de vérifier les mises à jour (HTTP {(int)resp.StatusCode}).\nVérifiez que le dépôt GitHub est public et possède au moins une Release.",
                                "Mise à jour",
                                MessageBoxButtons.OK,
                                MessageBoxIcon.Information)));
                    }
                    return;
                }

                string json = await resp.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;

                if (!root.TryGetProperty("tag_name", out var tagProp)) return;
                string tagName = tagProp.GetString() ?? "";
                string cleanRemote = tagName.TrimStart('v', 'V').Split('-')[0];

                if (!Version.TryParse(cleanRemote, out var remoteVer)) return;
                var currentVer = typeof(Form1).Assembly.GetName().Version ?? new Version(3, 5, 1, 0);
                var normalizedCurrent = new Version(currentVer.Major, currentVer.Minor, Math.Max(0, currentVer.Build));
                var normalizedRemote = new Version(remoteVer.Major, remoteVer.Minor, Math.Max(0, remoteVer.Build));

                if (normalizedRemote <= normalizedCurrent)
                {
                    if (manual)
                    {
                        this.BeginInvoke(new Action(() =>
                            MessageBox.Show(
                                $"Vous utilisez déjà la dernière version (v{normalizedCurrent}).",
                                "À jour",
                                MessageBoxButtons.OK,
                                MessageBoxIcon.Information)));
                    }
                    return;
                }

                // Find Serveur Manager .exe asset in GitHub Release
                string? exeUrl = null;
                if (root.TryGetProperty("assets", out var assetsProp) && assetsProp.ValueKind == JsonValueKind.Array)
                {
                    foreach (var asset in assetsProp.EnumerateArray())
                    {
                        string name = asset.TryGetProperty("name", out var n) ? (n.GetString() ?? "") : "";
                        if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) &&
                            (name.Contains("Serveur", StringComparison.OrdinalIgnoreCase) ||
                             name.Contains("ServerManager", StringComparison.OrdinalIgnoreCase)) &&
                            !name.Contains("Setup", StringComparison.OrdinalIgnoreCase))
                        {
                            exeUrl = asset.TryGetProperty("browser_download_url", out var u) ? u.GetString() : null;
                            break;
                        }
                    }
                }

                if (string.IsNullOrEmpty(exeUrl))
                {
                    if (manual)
                    {
                        this.BeginInvoke(new Action(() =>
                            MessageBox.Show(
                                $"Une nouvelle version ({tagName}) existe, mais l'exécutable du Serveur Manager n'y est pas attaché.",
                                "Mise à jour",
                                MessageBoxButtons.OK,
                                MessageBoxIcon.Warning)));
                    }
                    return;
                }

                this.BeginInvoke(new Action(async () =>
                {
                    var answer = MessageBox.Show(
                        $"Une nouvelle version du Serveur Manager ({tagName}) est disponible !\n\nVersion actuelle : v{normalizedCurrent}\nNouvelle version : {tagName}\n\nVoulez-vous télécharger et installer la mise à jour automatiquement ?",
                        "Mise à jour disponible",
                        MessageBoxButtons.YesNo,
                        MessageBoxIcon.Information);

                    if (answer == DialogResult.Yes)
                    {
                        await DownloadAndApplyUpdateAsync(exeUrl, tagName);
                    }
                }));
            }
            catch (Exception ex)
            {
                if (manual)
                {
                    this.BeginInvoke(new Action(() =>
                        MessageBox.Show(
                            $"Erreur lors de la vérification des mises à jour :\n{ex.Message}",
                            "Erreur",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Warning)));
                }
            }
            finally
            {
                if (manual && !this.IsDisposed)
                {
                    this.BeginInvoke(new Action(() =>
                    {
                        _btnCheckUpdate.Enabled = true;
                        _btnCheckUpdate.Text = "🔄 Mise à jour";
                    }));
                }
            }
        }

        private async Task DownloadAndApplyUpdateAsync(string downloadUrl, string remoteTag)
        {
            try
            {
                Log($"[MAJ] Téléchargement de la mise à jour {remoteTag}...");
                _btnCheckUpdate.Enabled = false;
                _btnCheckUpdate.Text = "⏳ Téléch...";

                string tempExe = Path.Combine(Path.GetTempPath(), "ServerManager.update.exe");
                using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(3) })
                {
                    client.DefaultRequestHeaders.Add("User-Agent", "DjerbaRentACar-ServerManager");
                    byte[] bytes = await client.GetByteArrayAsync(downloadUrl);
                    await File.WriteAllBytesAsync(tempExe, bytes);
                }

                string currentExe = Environment.ProcessPath ?? Application.ExecutablePath;
                string batPath = Path.Combine(Path.GetTempPath(), "update_rentcar_manager.bat");
                string batContent = $@"@echo off
timeout /t 2 /nobreak >nul
:retry
copy /y ""{tempExe}"" ""{currentExe}"" >nul 2>&1
if errorlevel 1 (
    timeout /t 1 /nobreak >nul
    goto retry
)
del ""{tempExe}"" >nul 2>&1
start """" ""{currentExe}""
del ""%~f0""
";
                await File.WriteAllTextAsync(batPath, batContent, Encoding.ASCII);

                Log("[MAJ] Redémarrage pour appliquer la mise à jour...");
                StopServer();
                StopWebClient();

                Process.Start(new ProcessStartInfo
                {
                    FileName = "cmd.exe",
                    Arguments = $"/c \"{batPath}\"",
                    CreateNoWindow = true,
                    UseShellExecute = false
                });

                Application.Exit();
            }
            catch (Exception ex)
            {
                Log($"[ERREUR MAJ] {ex.Message}");
                MessageBox.Show($"Échec du téléchargement de la mise à jour :\n{ex.Message}", "Erreur", MessageBoxButtons.OK, MessageBoxIcon.Error);
                _btnCheckUpdate.Enabled = true;
                _btnCheckUpdate.Text = "🔄 Mise à jour";
            }
        }
    }
}
