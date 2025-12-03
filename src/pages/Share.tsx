import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface PastAnswer {
  aiTask: string;
  userAnwer: string | null;
  createdDate: string;
}

interface SharedTwinData {
  twinOwnerId: string;
  twinOwnerName: string;
  expiresAt: string;
  pastAnswer?: PastAnswer[];
}

const RECORDS_PER_PAGE = 5;

export default function Share() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<SharedTwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchSharedData = async () => {
      if (!token) {
        setError('Invalid share token');
        setLoading(false);
        return;
      }

      try {
        // Try to fetch using the share endpoint first (for generated share tokens)
        let response = await apiFetch(`/api/user-reflection/share/${token}`);

        // If that fails with 404, try fetching directly by twin owner ID
        if (response.status === 404) {
          response = await apiFetch(`/api/user-reflection/user/twin/${token}`);
        }

        if (response.ok) {
          const sharedData = await response.json();
          setData(sharedData);
        } else if (response.status === 404) {
          setError('Share link expired or not found');
        } else if (response.status === 403) {
          setError('You do not have permission to view this content');
        } else {
          setError('Failed to load shared content');
        }
      } catch (err) {
        console.error('Error fetching shared data:', err);
        setError('Failed to load shared content');
      } finally {
        setLoading(false);
      }
    };

    fetchSharedData();
  }, [token]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="flex flex-col items-center gap-4">
          <Loader className="w-8 h-8 animate-spin text-logo-blue" />
          <p className="text-slate-600 font-medium">Loading shared content...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Unable to Load</h1>
          <p className="text-slate-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-logo-blue text-white rounded-lg hover:bg-logo-blue/90 transition"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">No Content</h1>
          <p className="text-slate-600 mb-6">The shared content could not be found.</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-logo-blue text-white rounded-lg hover:bg-logo-blue/90 transition"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  // Calculate pagination
  const records = useMemo(() => {
    return data?.pastAnswer || [];
  }, [data?.pastAnswer]);

  const totalPages = Math.ceil(records.length / RECORDS_PER_PAGE);
  const startIndex = (currentPage - 1) * RECORDS_PER_PAGE;
  const endIndex = startIndex + RECORDS_PER_PAGE;
  const displayedRecords = records.slice(startIndex, endIndex);

  const handlePreviousPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages, prev + 1));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <div className="mb-6">
            <h1 className="text-4xl font-bold text-slate-900">{data.twinOwnerName}'s AI Twin</h1>
            <p className="text-lg text-slate-600 mt-4">
              This is a read-only view of <span className="font-semibold text-logo-blue">{data.twinOwnerName}</span>'s AI Twin profile showcasing their learning journey and personality insights.
            </p>
            <p className="text-sm text-slate-500 mt-4">
              Share link expires on: <span className="font-semibold">{formatDate(data.expiresAt)}</span>
            </p>
          </div>
        </div>

        {/* Conversation History */}
        {data.pastAnswer && data.pastAnswer.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-slate-900">✨ Learning Journey ✨</h2>
              <div className="text-sm text-slate-500">
                {filteredRecords.length > 0 ? (
                  <span>
                    Showing {Math.min(displayCount, filteredRecords.length)} of {filteredRecords.length}
                  </span>
                ) : (
                  <span>0 records</span>
                )}
              </div>
            </div>

            {/* Search Bar */}
            <div className="mb-6 relative">
              <div className="relative flex items-center">
                <Search className="absolute left-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by AI insights or responses..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDisplayCount(RECORDS_PER_PAGE);
                  }}
                  className="w-full pl-10 pr-10 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-logo-blue focus:ring-1 focus:ring-logo-blue text-slate-700"
                />
                {searchQuery && (
                  <button
                    onClick={handleClearSearch}
                    className="absolute right-3 p-1 hover:bg-slate-100 rounded-lg transition"
                    title="Clear search"
                  >
                    <X className="w-4 h-4 text-slate-400" />
                  </button>
                )}
              </div>
              {searchQuery && (
                <p className="text-xs text-slate-500 mt-2">
                  {filteredRecords.length === 0
                    ? 'No records match your search'
                    : `Found ${filteredRecords.length} record${filteredRecords.length !== 1 ? 's' : ''}`}
                </p>
              )}
            </div>

            {/* Records Display */}
            {filteredRecords.length > 0 ? (
              <>
                <div className="space-y-6">
                  {displayedRecords.map((item, idx) => (
                    <div key={idx} className="border-l-4 border-logo-blue/30 pl-6 py-2">
                      <p className="text-xs text-slate-400 mb-2">{formatDate(item.createdDate)}</p>

                      {/* AI Task/Insight */}
                      {item.aiTask && (
                        <div className="mb-4 bg-gradient-to-r from-logo-blue/5 to-electric-teal/5 p-4 rounded-lg">
                          <p className="text-sm font-semibold text-slate-700 mb-2">AI Insight:</p>
                          <p className="text-slate-700 leading-relaxed text-sm">{item.aiTask}</p>
                        </div>
                      )}

                      {/* User Response */}
                      {item.userAnwer && (
                        <div className="bg-slate-50 p-4 rounded-lg">
                          <p className="text-sm font-semibold text-slate-700 mb-2">Response:</p>
                          <p className="text-slate-700 leading-relaxed text-sm">{item.userAnwer}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Load More Button */}
                {hasMoreRecords && (
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={handleLoadMore}
                      className="px-6 py-2 bg-logo-blue text-white rounded-lg hover:bg-logo-blue/90 transition font-medium"
                    >
                      Load More ({filteredRecords.length - displayCount} remaining)
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-slate-600">No records match your search query.</p>
              </div>
            )}
          </div>
        )}

        {(!data.pastAnswer || data.pastAnswer.length === 0) && (
          <div className="bg-white rounded-lg shadow-lg p-8 mb-8 text-center">
            <p className="text-slate-600">No learning journey data available yet.</p>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-slate-500 text-sm">
          <p>This is a read-only view of shared twin content.</p>
        </div>
      </div>
    </div>
  );
}
