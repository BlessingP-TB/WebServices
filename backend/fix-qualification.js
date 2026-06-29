import mysql from 'mysql2/promise';

async function fixQualification() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Sophia@74',
    database: 'labconnect'
  });

  try {
    // Get the user ID for Angel Bophelo
    const [users] = await connection.execute(
      'SELECT id FROM users WHERE email = ?',
      ['224220367@tut4life.ac.za']
    );

    if (users.length === 0) {
      console.log('User not found');
      return;
    }

    const userId = users[0].id;

    // Get current raw_text
    const [profiles] = await connection.execute(
      'SELECT raw_text FROM student_profiles WHERE user_id = ?',
      [userId]
    );

    if (profiles.length === 0) {
      console.log('Profile not found');
      return;
    }

    const currentText = profiles[0].raw_text;
    console.log('Current text:');
    console.log(currentText);
    console.log('\n');

    // Replace Information Technology with Computer Science
    const updatedText = currentText.replace(
      /Bachelor of Technology in Information Technology/gi,
      'Bachelor of Technology in Computer Science'
    );

    // Update the database
    await connection.execute(
      'UPDATE student_profiles SET raw_text = ? WHERE user_id = ?',
      [updatedText, userId]
    );

    console.log('Updated text:');
    console.log(updatedText);
    console.log('\nQualification updated successfully!');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await connection.end();
  }
}

fixQualification();
