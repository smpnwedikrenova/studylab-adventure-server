# Firestore Security Rules Configuration

## Overview
The StudyLab application requires specific Firestore security rules to function properly. These rules ensure that:
1. Authenticated users can create and manage their own quizzes
2. Teachers (Guru) can create assignments and materials
3. Students (Siswa) can view and interact with shared content
4. Users can only modify their own data

## Required Rules

Replace the current Firestore rules in your Firebase project with the following configuration:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return request.auth.uid == userId;
    }

    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    function isTeacher() {
      return getUserRole() == "Guru";
    }

    // Users collection
    match /users/{userId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && isOwner(userId);
      allow update, delete: if isAuthenticated() && isOwner(userId);
    }

    // Quizzes collection (created by teachers)
    match /quizzes/{quizId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && isTeacher();
      allow update, delete: if isAuthenticated() && isTeacher() && isOwner(resource.data.guruId);
    }

    // Assignments collection (created by teachers)
    match /assignments/{assignmentId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && isTeacher();
      allow update, delete: if isAuthenticated() && isTeacher() && isOwner(resource.data.guruId);
    }

    // Materials collection (created by teachers)
    match /materials/{materialId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && isTeacher();
      allow update, delete: if isAuthenticated() && isTeacher() && isOwner(resource.data.guruId);
    }

    // Rooms collection (created by teachers)
    match /rooms/{roomId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && isTeacher();
      allow update, delete: if isAuthenticated() && isTeacher() && isOwner(resource.data.guruId);

      // Nested leaderboard collection
      match /leaderboard/{studentId} {
        allow read: if isAuthenticated();
        allow write: if isAuthenticated();
      }
    }

    // Default deny for unknown collections
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## How to Apply These Rules

1. **Go to Firebase Console**: https://console.firebase.google.com/
2. **Select your project**: `studylab-krenova`
3. **Navigate to Firestore Database**:
   - Click on "Firestore Database" in the left sidebar
   - Click on the "Rules" tab at the top
4. **Replace the existing rules**:
   - Delete all existing rules
   - Paste the entire rules code from above
5. **Publish the rules**:
   - Click the "Publish" button

## Common Issues and Fixes

### "Missing or insufficient permissions" when creating assignments/materials
- **Cause**: Current rules don't allow write access to these collections
- **Fix**: Apply the rules above and ensure the current user has role = "Guru"

### API Key Gemini error
- **Cause**: Environment variables not properly loaded or Firebase config mismatch
- **Fix**: 
  1. Verify `.env.local` has all `NEXT_PUBLIC_GEMINI_API_KEY` variables
  2. Restart the development server: `npm run dev`
  3. Check browser console for actual error details

## Verifying the Setup

After applying the rules, test each feature:

1. **Create Quiz with AI**:
   - Go to Teacher Dashboard
   - Click "AI GENERATOR"
   - Fill in topic and click "Generate"
   - Should create quiz successfully

2. **Create Materials**:
   - Click "MATERI" tab
   - Fill in title and content
   - Click "Tambah Materi"
   - Should add material successfully

3. **Create Assignment**:
   - Click "TUGAS" tab
   - Fill in title, description, and class
   - Click "Buat Tugas"
   - Should create assignment successfully

## Troubleshooting

If you still encounter permission errors:
1. Clear browser cache and reload
2. Restart the development server
3. Check that the user is logged in with an email that has "Guru" role
4. Verify the `.env.local` file has the correct Firebase project credentials
5. Check Firestore rules were properly published (green checkmark appears)
