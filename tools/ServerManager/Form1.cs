using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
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
        private ServerState _state = ServerState.Stopped;
        private Process? _serverProcess = null;
        private readonly System.Windows.Forms.Timer _healthTimer = new();
        private readonly HttpClient _httpClient = new() { Timeout = TimeSpan.FromSeconds(2) };
        private string _backendDirectory = "";
        private string _localIp = "127.0.0.1";

        // UI Controls
        private Panel _pnlHeader = null!;
        private Label _lblTitle = null!;
        private Label _lblSubtitle = null!;
        private Label _lblVersion = null!;

        private Panel _pnlStatusCard = null!;
        private Label _lblStatusBadge = null!;
        private Label _lblStatusDetails = null!;
        private Label _lblIpAddress = null!;
        private Button _btnCopyIp = null!;
        private Button _btnTestBrowser = null!;

        private Panel _pnlControls = null!;
        private Button _btnStart = null!;
        private Button _btnStop = null!;
        private Button _btnRestart = null!;
        private Button _btnFirewall = null!;
        private Button _btnReinstall = null!;

        private Panel _pnlLogHeader = null!;
        private Label _lblLogTitle = null!;
        private Button _btnClearLogs = null!;
        private CheckBox _chkAutoScroll = null!;
        private RichTextBox _rtbLogs = null!;

        private StatusStrip _statusStrip = null!;
        private ToolStripStatusLabel _statusLabel = null!;

        public Form1()
        {
            InitializeComponentManual();
            InitializeServerManager();
        }

        private void InitializeComponentManual()
        {
            this.Text = "DJERBA RENT A CAR - Serveur Manager";
            this.Size = new Size(920, 680);
            this.MinimumSize = new Size(820, 580);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            this.BackColor = Color.FromArgb(248, 250, 252); // slate-50

            try
            {
                using var stream = typeof(Form1).Assembly.GetManifestResourceStream("ServerManager.app.ico");
                if (stream != null)
                {
                    this.Icon = new Icon(stream);
                }
                else
                {
                    this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                }
            }
            catch { }

            // Header Panel
            _pnlHeader = new Panel
            {
                Dock = DockStyle.Top,
                Height = 72,
                BackColor = Color.FromArgb(15, 23, 42), // slate-900
                Padding = new Padding(24, 12, 24, 12)
            };

            var picLogo = new PictureBox
            {
                Size = new Size(46, 46),
                Location = new Point(20, 13),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.Transparent
            };
            if (this.Icon != null)
            {
                picLogo.Image = this.Icon.ToBitmap();
            }

            _lblTitle = new Label
            {
                Text = "DJERBA RENT A CAR",
                Font = new Font("Segoe UI", 15f, FontStyle.Bold),
                ForeColor = Color.White,
                AutoSize = true,
                Location = new Point(76, 12)
            };

            _lblVersion = new Label
            {
                Text = "v3.5.1 - LAN SERVEUR",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(99, 102, 241), // indigo-500
                AutoSize = true,
                Location = new Point(288, 17)
            };

            _lblSubtitle = new Label
            {
                Text = "Gestionnaire autonome et panneau de contrôle du serveur backend",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(148, 163, 184), // slate-400
                AutoSize = true,
                Location = new Point(78, 40)
            };

            _pnlHeader.Controls.AddRange(new Control[] { picLogo, _lblTitle, _lblVersion, _lblSubtitle });

            // Status Card Panel
            _pnlStatusCard = new Panel
            {
                Dock = DockStyle.Top,
                Height = 88,
                BackColor = Color.White,
                Padding = new Padding(20, 14, 20, 14)
            };

            _lblStatusBadge = new Label
            {
                Text = "● SERVEUR ARRÊTÉ",
                Font = new Font("Segoe UI", 10.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(220, 38, 38), // red-600
                BackColor = Color.FromArgb(254, 226, 226), // red-100
                AutoSize = false,
                Size = new Size(200, 34),
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(24, 16)
            };

            _lblIpAddress = new Label
            {
                Text = "Adresse LAN : Détection en cours...",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                AutoSize = true,
                Location = new Point(240, 14)
            };

            _lblStatusDetails = new Label
            {
                Text = "Cliquez sur 'Démarrer le Serveur' pour lancer le backend et écouter sur le réseau local.",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(100, 116, 139),
                AutoSize = true,
                Location = new Point(240, 36)
            };

            _btnCopyIp = new Button
            {
                Text = "📋 Copier URL",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                Size = new Size(110, 32),
                Location = new Point(640, 16),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                BackColor = Color.FromArgb(241, 245, 249),
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand
            };
            _btnCopyIp.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnCopyIp.Click += (s, e) => CopyIpToClipboard();

            _btnTestBrowser = new Button
            {
                Text = "🌐 Tester (Navigateur)",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                Size = new Size(145, 32),
                Location = new Point(760, 16),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                BackColor = Color.FromArgb(241, 245, 249),
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand
            };
            _btnTestBrowser.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnTestBrowser.Click += (s, e) => OpenInBrowser();

            _pnlStatusCard.Controls.AddRange(new Control[] {
                _lblStatusBadge, _lblIpAddress, _lblStatusDetails, _btnCopyIp, _btnTestBrowser
            });

            // Action Controls Panel
            _pnlControls = new Panel
            {
                Dock = DockStyle.Top,
                Height = 64,
                BackColor = Color.FromArgb(248, 250, 252),
                Padding = new Padding(24, 10, 24, 10)
            };

            _btnStart = new Button
            {
                Text = "▶  DÉMARRER LE SERVEUR",
                Font = new Font("Segoe UI", 10.5f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(16, 185, 129), // emerald-500
                FlatStyle = FlatStyle.Flat,
                Size = new Size(230, 44),
                Location = new Point(24, 10),
                Cursor = Cursors.Hand
            };
            _btnStart.FlatAppearance.BorderSize = 0;
            _btnStart.Click += async (s, e) => await StartServerAsync();

            _btnStop = new Button
            {
                Text = "⏹  ARRÊTER",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(239, 68, 68), // red-500
                FlatStyle = FlatStyle.Flat,
                Size = new Size(130, 44),
                Location = new Point(265, 10),
                Enabled = false,
                Cursor = Cursors.Hand
            };
            _btnStop.FlatAppearance.BorderSize = 0;
            _btnStop.Click += (s, e) => StopServer();

            _btnRestart = new Button
            {
                Text = "🔄  REDÉMARRER",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                BackColor = Color.FromArgb(226, 232, 240),
                FlatStyle = FlatStyle.Flat,
                Size = new Size(140, 44),
                Location = new Point(405, 10),
                Enabled = false,
                Cursor = Cursors.Hand
            };
            _btnRestart.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnRestart.Click += async (s, e) => { StopServer(); await Task.Delay(1000); await StartServerAsync(); };

            _btnFirewall = new Button
            {
                Text = "🛡️  Ouvrir Pare-Feu",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(51, 65, 85),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(140, 44),
                Location = new Point(555, 10),
                Cursor = Cursors.Hand
            };
            _btnFirewall.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnFirewall.Click += (s, e) => ConfigureFirewall();

            _btnReinstall = new Button
            {
                Text = "📦  Réinstaller Dépendances",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(71, 85, 105),
                BackColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(180, 44),
                Location = new Point(705, 10),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Cursor = Cursors.Hand
            };
            _btnReinstall.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            _btnReinstall.Click += async (s, e) => await ForceReinstallAsync();

            _pnlControls.Controls.AddRange(new Control[] {
                _btnStart, _btnStop, _btnRestart, _btnFirewall, _btnReinstall
            });

            // Log Header Panel
            _pnlLogHeader = new Panel
            {
                Dock = DockStyle.Top,
                Height = 36,
                BackColor = Color.FromArgb(30, 41, 59), // slate-800
                Padding = new Padding(16, 6, 16, 6)
            };

            _lblLogTitle = new Label
            {
                Text = "JOURNAL D'EXÉCUTION DU SERVEUR (LOGS EN TEMPS RÉEL) :",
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
                Location = new Point(700, 8),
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
                Location = new Point(830, 6),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Cursor = Cursors.Hand
            };
            _btnClearLogs.FlatAppearance.BorderSize = 0;
            _btnClearLogs.Click += (s, e) => _rtbLogs.Clear();

            _pnlLogHeader.Controls.AddRange(new Control[] {
                _lblLogTitle, _chkAutoScroll, _btnClearLogs
            });

            // Log Console RichTextBox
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
            _statusStrip = new StatusStrip
            {
                BackColor = Color.FromArgb(241, 245, 249)
            };
            _statusLabel = new ToolStripStatusLabel
            {
                Text = "Prêt. Cliquez sur Démarrer pour lancer le serveur backend.",
                ForeColor = Color.FromArgb(71, 85, 105)
            };
            _statusStrip.Items.Add(_statusLabel);

            // Add all controls to Form
            this.Controls.Add(_rtbLogs);
            this.Controls.Add(_pnlLogHeader);
            this.Controls.Add(_pnlControls);
            this.Controls.Add(_pnlStatusCard);
            this.Controls.Add(_pnlHeader);
            this.Controls.Add(_statusStrip);

            this.FormClosing += Form1_FormClosing;
        }

        private void InitializeServerManager()
        {
            _backendDirectory = FindBackendDirectory();
            _localIp = DetectLocalIp();
            _lblIpAddress.Text = $"Adresse LAN : http://{_localIp}:3000";

            Log("[SERVEUR MANAGER] Application démarrée.");
            Log($"Dossier Backend : {_backendDirectory}");
            Log($"Adresse IP Locale détectée : {_localIp}");

            // Configure health timer (checks every 2 seconds when running)
            _healthTimer.Interval = 2000;
            _healthTimer.Tick += async (s, e) => await CheckServerHealthAsync();

            // Check if server is already running on port 3000
            if (IsPortOccupied(3000))
            {
                Log("[INFO] Un service écoute déjà sur le port 3000.");
                SetServerState(ServerState.Running, "En ligne (Processus existant détecté)");
                _healthTimer.Start();
            }
            else
            {
                SetServerState(ServerState.Stopped, "Prêt à démarrer");
            }
        }

        private void SetServerState(ServerState state, string details)
        {
            _state = state;
            _lblStatusDetails.Text = details;
            _statusLabel.Text = details;

            switch (state)
            {
                case ServerState.Stopped:
                    _lblStatusBadge.Text = "● SERVEUR ARRÊTÉ";
                    _lblStatusBadge.ForeColor = Color.FromArgb(220, 38, 38);
                    _lblStatusBadge.BackColor = Color.FromArgb(254, 226, 226);
                    _btnStart.Enabled = true;
                    _btnStop.Enabled = false;
                    _btnRestart.Enabled = false;
                    _btnReinstall.Enabled = true;
                    _healthTimer.Stop();
                    break;

                case ServerState.Starting:
                    _lblStatusBadge.Text = "● INITIALISATION...";
                    _lblStatusBadge.ForeColor = Color.FromArgb(217, 119, 6);
                    _lblStatusBadge.BackColor = Color.FromArgb(254, 243, 199);
                    _btnStart.Enabled = false;
                    _btnStop.Enabled = true;
                    _btnRestart.Enabled = false;
                    _btnReinstall.Enabled = false;
                    break;

                case ServerState.Running:
                    _lblStatusBadge.Text = "● SERVEUR EN LIGNE";
                    _lblStatusBadge.ForeColor = Color.FromArgb(22, 163, 74);
                    _lblStatusBadge.BackColor = Color.FromArgb(220, 252, 231);
                    _btnStart.Enabled = false;
                    _btnStop.Enabled = true;
                    _btnRestart.Enabled = true;
                    _btnReinstall.Enabled = false;
                    _healthTimer.Start();
                    break;

                case ServerState.Stopping:
                    _lblStatusBadge.Text = "● ARRÊT EN COURS...";
                    _lblStatusBadge.ForeColor = Color.FromArgb(100, 116, 139);
                    _lblStatusBadge.BackColor = Color.FromArgb(241, 245, 249);
                    _btnStart.Enabled = false;
                    _btnStop.Enabled = false;
                    _btnRestart.Enabled = false;
                    _btnReinstall.Enabled = false;
                    break;
            }
        }

        private async Task StartServerAsync()
        {
            if (_state == ServerState.Running || _state == ServerState.Starting) return;

            SetServerState(ServerState.Starting, "Vérification des composants requis...");
            Log("========================================================");
            Log("🚀 LANCEMENT DU SERVEUR BACKEND");
            Log("========================================================");

            // Step 1: Detect Node.js
            string? nodePath = FindNodeExecutable();
            if (string.IsNullOrEmpty(nodePath))
            {
                Log("[ERREUR CRITIQUE] Node.js n'a pas été trouvé sur votre ordinateur !");
                MessageBox.Show(
                    "Node.js est nécessaire pour exécuter le serveur backend.\n\n" +
                    "Veuillez télécharger et installer Node.js (version LTS) depuis :\n" +
                    "https://nodejs.org\n\n" +
                    "Une fois installé, relancez cette application.",
                    "Node.js Manquant",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                SetServerState(ServerState.Stopped, "Node.js introuvable");
                return;
            }
            Log($"✓ Node.js détecté : {nodePath}");

            // Step 2: Check & Copy .env
            string envFile = Path.Combine(_backendDirectory, ".env");
            string envExample = Path.Combine(_backendDirectory, ".env.example");
            if (!File.Exists(envFile))
            {
                if (File.Exists(envExample))
                {
                    Log("[CONFIG] Création automatique de .env depuis .env.example...");
                    try
                    {
                        File.Copy(envExample, envFile);
                        Log("✓ Fichier .env configuré avec succès.");
                    }
                    catch (Exception ex)
                    {
                        Log($"[AVERTISSEMENT] Impossible de créer .env : {ex.Message}");
                    }
                }
                else
                {
                    Log("[AVERTISSEMENT] Fichier .env absent.");
                }
            }

            // Step 3: Check node_modules (Auto-install on first run!)
            string nodeModules = Path.Combine(_backendDirectory, "node_modules");
            if (!Directory.Exists(nodeModules))
            {
                SetServerState(ServerState.Starting, "Premier lancement : Installation des dépendances npm...");
                Log("========================================================");
                Log("📦 PREMIER LANCEMENT DÉTECTÉ : INSTALLATION DES DÉPENDANCES");
                Log("Veuillez patienter pendant l'installation (1 à 2 minutes)...");
                Log("========================================================");

                bool installSuccess = await RunProcessWithLogsAsync("npm.cmd", "ci", _backendDirectory);
                if (!installSuccess)
                {
                    Log("[INFO] Essai alternatif avec 'npm install'...");
                    installSuccess = await RunProcessWithLogsAsync("npm.cmd", "install", _backendDirectory);
                }

                if (!installSuccess || !Directory.Exists(nodeModules))
                {
                    Log("[ERREUR] L'installation des dépendances npm a échoué.");
                    SetServerState(ServerState.Stopped, "Erreur npm install");
                    return;
                }
                Log("✓ Dépendances installées avec succès.");
            }

            // Step 4: Check dist/main.js (Auto-build on first run!)
            string distMain = Path.Combine(_backendDirectory, "dist", "main.js");
            if (!File.Exists(distMain))
            {
                SetServerState(ServerState.Starting, "Premier lancement : Compilation TypeScript...");
                Log("========================================================");
                Log("🔨 COMPILATION DU PROJET (npm run build)");
                Log("========================================================");

                bool buildSuccess = await RunProcessWithLogsAsync("npm.cmd", "run build", _backendDirectory);
                if (!buildSuccess || !File.Exists(distMain))
                {
                    Log("[ERREUR] La compilation du projet a échoué.");
                    SetServerState(ServerState.Stopped, "Erreur build");
                    return;
                }
                Log("✓ Compilation terminée avec succès.");
            }

            // Step 5: Free Port 3000 if blocked by old dead process
            if (IsPortOccupied(3000))
            {
                Log("[NETTOYAGE] Le port 3000 est actuellement occupé. Libération du port...");
                KillProcessesOnPort(3000);
                await Task.Delay(1000);
            }

            // Step 6: Start node dist/main.js
            SetServerState(ServerState.Starting, "Démarrage du processus NestJS...");
            Log($"[LANCEMENT] node dist/main.js dans {_backendDirectory}");

            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = nodePath,
                    Arguments = "dist/main.js",
                    WorkingDirectory = _backendDirectory,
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
                            args.Data.Contains("Listening on") ||
                            args.Data.Contains("Starting Nest application"))
                        {
                            this.BeginInvoke(new Action(() => {
                                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:3000");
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
                        Log("[SERVEUR] Le processus du serveur s'est arrêté.");
                        SetServerState(ServerState.Stopped, "Serveur arrêté");
                        _serverProcess = null;
                    }));
                };

                _serverProcess.Start();
                _serverProcess.BeginOutputReadLine();
                _serverProcess.BeginErrorReadLine();

                // Wait up to 10 seconds for healthy ping
                _ = Task.Run(async () =>
                {
                    for (int i = 0; i < 15; i++)
                    {
                        await Task.Delay(1000);
                        if (await PingServerAsync())
                        {
                            this.BeginInvoke(new Action(() =>
                            {
                                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:3000");
                                Log("========================================================");
                                Log($"🟢 SERVEUR OPÉRATIONNEL SUR http://{_localIp}:3000");
                                Log("========================================================");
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
            SetServerState(ServerState.Stopping, "Arrêt du serveur en cours...");
            Log("[ARRÊT] Arrêt du serveur demandé...");

            try
            {
                if (_serverProcess != null && !_serverProcess.HasExited)
                {
                    KillProcessTree(_serverProcess.Id);
                    _serverProcess = null;
                }
            }
            catch (Exception ex)
            {
                Log($"[INFO] {ex.Message}");
            }

            KillProcessesOnPort(3000);
            SetServerState(ServerState.Stopped, "Serveur arrêté");
            Log("✓ Serveur arrêté avec succès.");
        }

        private async Task ForceReinstallAsync()
        {
            var res = MessageBox.Show(
                "Voulez-vous réinstaller les dépendances npm et recompiler le projet backend ?\nCette opération peut prendre 1 à 2 minutes.",
                "Confirmation de réinstallation",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question
            );
            if (res != DialogResult.Yes) return;

            StopServer();
            SetServerState(ServerState.Starting, "Réinstallation des dépendances...");
            Log("========================================================");
            Log("📦 RÉINSTALLATION DES DÉPENDANCES NPM");
            Log("========================================================");

            await RunProcessWithLogsAsync("npm.cmd", "install", _backendDirectory);
            Log("🔨 Recompilation du backend (npm run build)...");
            await RunProcessWithLogsAsync("npm.cmd", "run build", _backendDirectory);
            Log("✓ Réinstallation et compilation terminées !");
            SetServerState(ServerState.Stopped, "Réinstallation terminée. Prêt à démarrer.");
        }

        private void ConfigureFirewall()
        {
            string batFile = Path.Combine(_backendDirectory, "OUVRIR_PARE_FEU.bat");
            if (File.Exists(batFile))
            {
                try
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = batFile,
                        UseShellExecute = true,
                        Verb = "runas"
                    };
                    Process.Start(psi);
                    Log("[PARE-FEU] Script d'ouverture du port 3000 exécuté avec élévation administrateur.");
                }
                catch (Exception ex)
                {
                    Log($"[ERREUR PARE-FEU] {ex.Message}");
                }
            }
            else
            {
                // Direct netsh command
                try
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = "netsh",
                        Arguments = "advfirewall firewall add rule name=\"RentACar Backend (Port 3000)\" dir=in action=allow protocol=TCP localport=3000",
                        UseShellExecute = true,
                        Verb = "runas"
                    };
                    Process.Start(psi);
                    Log("[PARE-FEU] Règle de pare-feu ajoutée pour le port 3000.");
                }
                catch (Exception ex)
                {
                    Log($"[ERREUR PARE-FEU] {ex.Message}");
                }
            }
        }

        private void CopyIpToClipboard()
        {
            string url = $"http://{_localIp}:3000";
            Clipboard.SetText(url);
            _statusLabel.Text = $"URL copiée dans le presse-papier : {url}";
            MessageBox.Show($"Adresse URL copiée :\n{url}\n\nVous pouvez la coller dans l'écran de connexion de l'application client.", "URL Copiée", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        private void OpenInBrowser()
        {
            string url = $"http://localhost:3000/version";
            try
            {
                Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
            }
            catch (Exception ex)
            {
                Log($"[INFO] Impossible d'ouvrir le navigateur : {ex.Message}");
            }
        }

        private async Task CheckServerHealthAsync()
        {
            bool isHealthy = await PingServerAsync();
            if (isHealthy && _state != ServerState.Running)
            {
                SetServerState(ServerState.Running, $"En ligne sur http://{_localIp}:3000");
            }
            else if (!isHealthy && _state == ServerState.Running)
            {
                SetServerState(ServerState.Starting, "En attente de réponse...");
            }
        }

        private async Task<bool> PingServerAsync()
        {
            try
            {
                var resp = await _httpClient.GetAsync("http://127.0.0.1:3000/ping");
                return resp.IsSuccessStatusCode;
            }
            catch
            {
                return false;
            }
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

        private string FindBackendDirectory()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string[] candidates = new[]
            {
                Path.Combine(baseDir, "backend"),
                baseDir,
                Path.Combine(baseDir, "..", "backend"),
                Path.Combine(baseDir, "..", "..", "backend"),
                Path.Combine(baseDir, "..", "..", "..", "backend"),
                Path.Combine(baseDir, "..", "..", "..", "..", "backend"),
                Directory.GetCurrentDirectory(),
                Path.Combine(Directory.GetCurrentDirectory(), "backend")
            };

            foreach (var c in candidates)
            {
                try
                {
                    string fullPath = Path.GetFullPath(c);
                    if (Directory.Exists(fullPath) && File.Exists(Path.Combine(fullPath, "package.json")))
                    {
                        string content = File.ReadAllText(Path.Combine(fullPath, "package.json"));
                        if (content.Contains("\"name\": \"backend\"") || content.Contains("nest build"))
                        {
                            return fullPath;
                        }
                    }
                }
                catch { }
            }

            return Path.GetFullPath(Path.Combine(baseDir, "..", "backend"));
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
                        string firstLine = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)[0].Trim();
                        if (File.Exists(firstLine)) return firstLine;
                    }
                }
            }
            catch { }

            string[] commonPaths = new[]
            {
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"npm\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\node\node.exe")
            };

            foreach (var p in commonPaths)
            {
                if (File.Exists(p)) return p;
            }

            return null;
        }

        private string DetectLocalIp()
        {
            try
            {
                foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

                    var props = ni.GetIPProperties();
                    foreach (var addr in props.UnicastAddresses)
                    {
                        if (addr.Address.AddressFamily == AddressFamily.InterNetwork)
                        {
                            string ip = addr.Address.ToString();
                            if (!ip.StartsWith("127.") && !ip.StartsWith("169.254."))
                            {
                                return ip;
                            }
                        }
                    }
                }
            }
            catch { }

            return "127.0.0.1";
        }

        private bool IsPortOccupied(int port)
        {
            try
            {
                var ipProps = IPGlobalProperties.GetIPGlobalProperties();
                var listeners = ipProps.GetActiveTcpListeners();
                foreach (var ep in listeners)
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

            string timestamp = DateTime.Now.ToString("HH:mm:ss");
            _rtbLogs.AppendText($"[{timestamp}] {message}\n");

            if (_chkAutoScroll.Checked)
            {
                _rtbLogs.SelectionStart = _rtbLogs.Text.Length;
                _rtbLogs.ScrollToCaret();
            }
        }

        private void Form1_FormClosing(object? sender, FormClosingEventArgs e)
        {
            if (_state == ServerState.Running || _serverProcess != null)
            {
                var res = MessageBox.Show(
                    "Le serveur backend est toujours en cours d'exécution.\n\nVoulez-vous arrêter le serveur avant de quitter l'application ?",
                    "Fermeture du Serveur Manager",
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
                }
            }
        }
    }
}
