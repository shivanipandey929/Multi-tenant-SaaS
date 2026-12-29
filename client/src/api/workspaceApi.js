import { apiClient } from './client';

export async function registerOrganization(payload) {
  const res = await apiClient.post('/auth/register', payload);
  return res.data.data;
}

export async function loginUser(payload) {
  const res = await apiClient.post('/auth/login', payload);
  return res.data.data;
}

export async function logoutUser() {
  const res = await apiClient.post('/auth/logout');
  return res.data;
}

export async function logoutAllDevices() {
  const res = await apiClient.post('/auth/logout-all');
  return res.data;
}

export async function forgotPassword(payload) {
  const res = await apiClient.post('/auth/forgot-password', payload);
  return res.data;
}

export async function resetPassword(payload) {
  const res = await apiClient.post('/auth/reset-password', payload);
  return res.data;
}

export async function fetchOptionalSession() {
  const res = await apiClient.get('/auth/session');
  return res.data.data;
}

export async function fetchWorkspaceSummary(days = 30) {
  const res = await apiClient.get('/workspace/summary', { params: { days } });
  return res.data.data;
}

export async function fetchMyWork() {
  const res = await apiClient.get('/workspace/my-work');
  return res.data.data;
}

export async function fetchWorkspaceActivity(params) {
  const cleanParams = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await apiClient.get('/workspace/activity', { params: cleanParams });
  return res.data;
}

export async function fetchWorkspaceMembers() {
  const res = await apiClient.get('/workspace/members');
  return res.data.data;
}

export async function fetchTeamMembers() {
  const res = await apiClient.get('/team');
  return res.data.data;
}

export async function addTeamMember(payload) {
  const res = await apiClient.post('/team', payload);
  return res.data.data;
}

export async function updateTeamMember(id, payload) {
  const res = await apiClient.patch(`/team/${id}`, payload);
  return res.data.data;
}

export async function fetchRecords(params) {
  const cleanParams = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await apiClient.get('/projects', { params: cleanParams });
  return res.data;
}

export function getExportCsvUrl(params) {
  const base = import.meta.env.VITE_API_BASE_URL || '/api';
  const cleanParams = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const qs = new URLSearchParams(cleanParams).toString();
  return `${base}/workspace/reports/export.csv${qs ? `?${qs}` : ''}`;
}

export async function bulkRecordsAction(payload) {
  const res = await apiClient.post('/projects/bulk', payload);
  return res.data;
}

export async function fetchRecordById(id) {
  const res = await apiClient.get(`/projects/${id}`);
  return res.data.data;
}

export async function createRecord(payload) {
  const res = await apiClient.post('/projects', payload);
  return res.data.data;
}

export async function updateRecord(id, payload) {
  const res = await apiClient.patch(`/projects/${id}`, payload);
  return res.data.data;
}

export async function updateProjectStatus(id, status) {
  const res = await apiClient.patch(`/projects/${id}/status`, { status });
  return res.data.data;
}

export async function deleteRecord(id) {
  const res = await apiClient.delete(`/projects/${id}`);
  return res.data;
}

export async function restoreRecord(id) {
  const res = await apiClient.post(`/projects/${id}/restore`);
  return res.data.data;
}

export async function permanentDeleteRecord(id) {
  const res = await apiClient.delete(`/projects/${id}/permanent`);
  return res.data;
}

export async function fetchRecordActivities(projectId) {
  const res = await apiClient.get(`/projects/${projectId}/activities`);
  return res.data.data;
}

export async function fetchTasks(projectId) {
  const res = await apiClient.get(`/projects/${projectId}/tasks`);
  return res.data.data;
}

export async function createTask(projectId, payload) {
  const res = await apiClient.post(`/projects/${projectId}/tasks`, payload);
  return res.data;
}

export async function updateTask(projectId, taskId, payload) {
  const res = await apiClient.patch(`/projects/${projectId}/tasks/${taskId}`, payload);
  return res.data;
}

export async function deleteTask(projectId, taskId) {
  const res = await apiClient.delete(`/projects/${projectId}/tasks/${taskId}`);
  return res.data;
}

export async function fetchComments(projectId) {
  const res = await apiClient.get(`/projects/${projectId}/comments`);
  return res.data.data;
}

export async function createComment(projectId, payload) {
  const res = await apiClient.post(`/projects/${projectId}/comments`, payload);
  return res.data.data;
}

export async function updateComment(projectId, commentId, payload) {
  const res = await apiClient.patch(`/projects/${projectId}/comments/${commentId}`, payload);
  return res.data.data;
}

export async function deleteComment(projectId, commentId) {
  const res = await apiClient.delete(`/projects/${projectId}/comments/${commentId}`);
  return res.data;
}

export async function fetchNotifications() {
  const res = await apiClient.get('/notifications');
  return res.data;
}

export async function markNotificationRead(id) {
  const res = await apiClient.patch(`/notifications/${id}/read`);
  return res.data.data;
}

export async function markAllNotificationsRead() {
  const res = await apiClient.post('/notifications/read-all');
  return res.data;
}

export async function updateProfileSettings(payload) {
  const res = await apiClient.patch('/settings/profile', payload);
  return res.data.data;
}

export async function updateOrganizationSettings(payload) {
  const res = await apiClient.patch('/settings/organization', payload);
  return res.data.data;
}

export async function uploadUserAvatar(file) {
  const formData = new FormData();
  formData.append('avatar', file);
  const res = await apiClient.post('/settings/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function removeUserAvatar() {
  const res = await apiClient.delete('/settings/avatar');
  return res.data.data;
}

export async function uploadCampaignAttachment(campaignId, file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post(`/campaigns/${campaignId}/attachments`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export function getAttachmentUrl(campaignId, attachmentId) {
  return `/api/campaigns/${campaignId}/attachments/${attachmentId}`;
}

export async function deleteCampaignAttachment(campaignId, attachmentId) {
  const res = await apiClient.delete(`/campaigns/${campaignId}/attachments/${attachmentId}`);
  return res.data.data;
}
