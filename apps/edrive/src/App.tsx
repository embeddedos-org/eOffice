import { useState } from 'react';
import TopBar from './components/TopBar';
import FileExplorer from './components/FileExplorer';
import FilePreview from './components/FilePreview';
import UploadZone from './components/UploadZone';
import EBotSidebar from './components/EBotSidebar';
import StatusBar from './components/StatusBar';
import InputDialog from '../../shared/InputDialog';
import { useDrive } from './hooks/useDrive';
import { useEBot } from './hooks/useEBot';
import { LoginScreen } from '../../shared/LoginScreen';

function EdriveApp() {
  const [ebotOpen, setEbotOpen] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const drive = useDrive();
  const ebot = useEBot();

  const handleNewFolder = () => {
    setShowNewFolder(true);
  };

  const handleCreateFolder = (name: string) => {
    drive.createFolder(name);
    setShowNewFolder(false);
  };

  return (
    <div className="edrive-app">
      <TopBar
        onUpload={() => setShowUpload((p) => !p)}
        onNewFolder={handleNewFolder}
        ebotOpen={ebotOpen}
        onToggleEBot={() => setEbotOpen((p) => !p)}
        connected={ebot.connected}
        viewMode={drive.viewMode}
        onToggleView={() => drive.setViewMode((v) => v === 'grid' ? 'list' : 'grid')}
      />
      <div className="edrive-body">
        <FileExplorer
          children={drive.children}
          currentPath={drive.currentPath}
          selectedFileId={drive.selectedFileId}
          viewMode={drive.viewMode}
          onSelect={drive.setSelectedFileId}
          onOpen={(f) => drive.navigateTo(f.id, f.name)}
          onNavigateBreadcrumb={drive.navigateToBreadcrumb}
          onMoveFile={drive.moveFile}
        />
        {drive.selectedFile && (
          <FilePreview
            key={drive.selectedFile.id}
            file={drive.selectedFile}
            formatSize={drive.formatSize}
            onGenerateShareLink={drive.generateShareLink}
            onDelete={drive.removeFile}
            onRename={drive.renameFile}
          />
        )}
        <EBotSidebar
          open={ebotOpen}
          connected={ebot.connected}
          loading={ebot.loading}
          onClose={() => setEbotOpen(false)}
          onSearchFiles={ebot.searchFiles}
          onSummarizeFile={ebot.summarizeFile}
        />
      </div>
      {showUpload && (
        <UploadZone onUpload={drive.simulateUpload} uploads={drive.uploads} />
      )}

      <InputDialog
        open={showNewFolder}
        title="New Folder"
        label="Folder Name"
        placeholder="e.g., Documents"
        onConfirm={handleCreateFolder}
        onCancel={() => setShowNewFolder(false)}
      />

      <StatusBar
        fileCount={drive.files.length}
        totalSize={drive.formatSize(drive.totalSize)}
        connected={ebot.connected}
      />
    </div>
  );
}


export default function App() {
  return (
    <LoginScreen appName="eDrive" appIcon="📁">
      <EdriveApp />
    </LoginScreen>
  );
}
