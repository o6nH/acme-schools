const db = require('..');
const {hash, verify, isLegacy} = require('../utils/hash');

// Model Definition
const Student = db.define('student', 
  {
    id: {
      type: db.Sequelize.UUID,
      defaultValue: db.Sequelize.UUIDV4,
      primaryKey: true
    },
    firstName: {
      type: db.Sequelize.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    lastName: {
      type: db.Sequelize.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    password: {
      type: db.Sequelize.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    email: {
      type: db.Sequelize.STRING,
      allowNull: false,
      // unique: true,
      validate: {
        isEmail: true,
        notEmpty: true
      }
    },
    gpa: {
      type: db.Sequelize.DECIMAL
    },
    imageUrl: {
      type: db.Sequelize.STRING(800),
      validate: {
        isUrl: true
      }
    }
  }, 
  {//Model Options (can include Lifecyle Events (a.k.a. Hooks) too)
    // Queries leave the password hash out unless they ask for it with Student.scope('withPassword')
    defaultScope: {
      attributes: {exclude: ['password']}
    },
    scopes: {
      withPassword: {}
    },
    hooks: {
      beforeCreate: async user => {
        user.password = await hash(user.password);
      }
    }
  }
);

// Lifecycle Events (a.k.a. Hooks)
Student.beforeValidate(studentSubmitted => {
  if(studentSubmitted.schoolId === '') {
    studentSubmitted.schoolId = null
  }
});


// Instance Methods
// A new or logged-in student instance still holds its hash, so drop it whenever one is sent as JSON
Student.prototype.toJSON = function () {
  const student = this.get({plain: true});
  delete student.password;
  return student;
};

// Class Methods
Student.putItUp = async function (id, updatesObj) {
  const student = await this.findByPk(id);
  const updatedStudent = {...student, ...updatesObj};
  return await student.update(updatedStudent, {fields: ['firstName', 'lastName', 'email', 'gpa', 'schoolId', 'imageUrl']});
};

Student.remove = async function (id) {
  const student = await this.findByPk(id);
  await student.destroy();
};

Student.login = async function (email, password) {
  // Emails are not unique, so check every student with this one
  const students = await this.scope('withPassword').findAll({where: {email}});
  for (const student of students) {
    if (await verify(password, student.password)) {
      // Replace an old unsalted hash now, while we have the password
      if (isLegacy(student.password)) {
        await student.update({password: await hash(password)}, {fields: ['password']});
      }
      return student;
    }
  }
  return null;
}

module.exports = Student;