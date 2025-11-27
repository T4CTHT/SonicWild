import React, { useEffect, useState } from 'react';
import * as path from 'path-browserify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface Props {
  ip: string;
  isOpen: boolean;
  onClose: () => void;
}

interface Entry {
  name: string;
  isDir: boolean;
}

interface FolderData {
  path: string;
  entries: Entry[];
}

const ArchiveFilePicker: React.FC<Props> = ({ ip, isOpen, onClose }) => {
  const [currentFolder, setCurrentFolder] = useState<FolderData | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

    const fetchFolder = async (folderPath: string) => {
      setLoading(true);
      console.log('📡 Fetching folder:', folderPath, 'for IP:', ip); // ✅ Log IP and path

      try {
        const response = await fetch('http://localhost:3000/browse-archive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: ip,           // ✅ Correct key for backend
            relativePath: folderPath // ✅ Path to browse
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Server error: ${errorText}`);
        }

        const folderData = await response.json();
        setCurrentFolder(folderData);
        setSelected(null);
      } catch (err) {
        console.error('❌ Fetch error:', err.message);
      } finally {
        setLoading(false);
      }
    };


  useEffect(() => {
    if (isOpen) {
      fetchFolder(''); // load root folder
    }
  }, [isOpen]);


  const launchViewer = async () => {}; // commnet out befroeenableing below
  /*const launchViewer = async () => {
    if (!selected) return;
    const res = await fetch('/run-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ipAddress: ip,
        userId: 'chatak',
        password: 'chatak',
        commandType: 'archive3d_forest_view',
        filterValue: selected,
      }),
    });
    const result = await res.text();
    alert(`Viewer launched: ${result}`);
    onClose();
  };*/  

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Select Archive File</DialogTitle>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-muted">Loading...</p>
        ) : (
          <>
            <h2 className="text-sm font-semibold mb-2">📁 {currentFolder?.path}</h2>
            <ul className="max-h-64 overflow-y-auto space-y-1">
              {currentFolder?.entries?.map((entry) => {
                const fullPath = path.posix.join(currentFolder.path, entry.name);
                return (
                  <li
                    key={entry.name}
                    className={`p-2 border rounded cursor-pointer text-sm ${
                      selected === fullPath ? 'bg-blue-100' : ''
                    }`}
                    onClick={() =>
                      entry.isDir ? fetchFolder(fullPath) : setSelected(fullPath)
                    }
                  >
                    {entry.isDir ? '📁' : '📄'} {entry.name}
                  </li>
                );
              })}
            </ul>
            <Button
              onClick={launchViewer}
              disabled={!selected}
              className="mt-4 w-full"
            >
              Launch Viewer
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ArchiveFilePicker;
