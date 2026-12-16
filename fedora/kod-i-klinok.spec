Name:           kod-i-klinok
Version:        3.0.0
Release:        1%{?dist}
Summary:        Turn-based fantasy RPG for learning Python
Summary(ru):    Пошаговая фэнтези-RPG для изучения Python

License:        MIT
URL:            https://example.org/kod-i-klinok
Source0:        %{name}-%{version}.tar.gz

BuildArch:      noarch
Requires:       python3 >= 3.10
Requires:       python3-gobject
Requires:       gtk3
Requires:       (webkit2gtk4.1 or webkit2gtk4.0)

%description
Код и Клинок (Code & Blade) — пошаговая фэнтези-RPG с видом сверху, где рыцарь
Арден действует через настоящий Python-код (Pyodide), исполняемый прямо в
приложении. Включает обновлённый светлый интерфейс, анимированный лист спрайтов
главного героя, все 12 сюжетных глав (126 заданий + 12 боссов), 4 Мастерские и Эпилог по кибербезопасности.

%prep
%autosetup

%build
# Интерпретируемое приложение (Python + HTML/JS/CSS), компиляция не требуется

%install
install -d %{buildroot}%{_datadir}/%{name}
install -d %{buildroot}%{_bindir}
install -d %{buildroot}%{_datadir}/applications
install -d %{buildroot}%{_datadir}/icons/hicolor/scalable/apps
install -d %{buildroot}%{_datadir}/icons/hicolor/256x256/apps

cp -a index.html kod-i-klinok-app.py README.md css js data python assets scripts tests \
  %{buildroot}%{_datadir}/%{name}/
if [ -d vendor ]; then
  cp -a vendor %{buildroot}%{_datadir}/%{name}/
fi
chmod 0755 %{buildroot}%{_datadir}/%{name}/kod-i-klinok-app.py

cat > %{buildroot}%{_bindir}/%{name} <<'EOF'
#!/usr/bin/env bash
export KOD_I_KLINOK_DIR="/usr/share/kod-i-klinok"
exec python3 "/usr/share/kod-i-klinok/kod-i-klinok-app.py" "$@"
EOF
chmod 0755 %{buildroot}%{_bindir}/%{name}

install -m 0644 fedora/kod-i-klinok.desktop \
  %{buildroot}%{_datadir}/applications/%{name}.desktop
install -m 0644 assets/icons/kod-i-klinok.svg \
  %{buildroot}%{_datadir}/icons/hicolor/scalable/apps/%{name}.svg
install -m 0644 assets/icons/kod-i-klinok.png \
  %{buildroot}%{_datadir}/icons/hicolor/256x256/apps/%{name}.png

%files
%doc README.md
%{_bindir}/%{name}
%{_datadir}/%{name}
%{_datadir}/applications/%{name}.desktop
%{_datadir}/icons/hicolor/scalable/apps/%{name}.svg
%{_datadir}/icons/hicolor/256x256/apps/%{name}.png

%changelog
* Wed Dec 16 2026 Kod i Klinok Builder <builder@localhost> - 3.0.0-1
- Full release: all 12 chapters (126 story quests), 4 Workshops, and Cybersecurity Epilogue
- Added virtual filesystem (with/csv/json), hero.cast(), hero.build_bridge(), hero.can_move()

* Tue Dec 15 2026 Kod i Klinok Builder <builder@localhost> - 2.0.0-1
- Redesigned light UI with macOS-style dark code editor and sage-green accents
- Added custom 4-directional hero spritesheet (idle, walk, attack)
- Added Chapters 2 (Village), 3 (Castle Gates), and Workshop I (Calculator)

* Tue Dec 15 2026 Kod i Klinok Builder <builder@localhost> - 1.0.0-1
- Initial Fedora RPM package with Stage 1 (Chapter 1: Chapel of Silence)
