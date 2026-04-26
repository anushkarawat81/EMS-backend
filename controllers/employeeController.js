import Employee from "../models/Employee.js";
import User from "../models/User.js";
import bcrypt from "bcrypt";

// Get employees
// GET /api/employees

export const getEmployees = async (req, res) => {
  try {
      
    // Get query params from frontend  
    const { department, page = 1, limit = 8 } = req.query;
      
      
    // Create filter object
    const query = {};
    if (department) query.department = department;
      

    // Convert page & limit from string to number. From query param we get data in string format.
    const pageNumber = Math.max(1, Number(page) || 1);
    const limitNumber = Math.max(1, Number(limit) || 8);

      

    // Calculate how many items to skip
      const skip = (pageNumber - 1) * limitNumber;
       

    // fetch paginated employees 
    const employees = await Employee.find(query)
      .sort({ createdAt: -1 })   //latest display first
      .skip(skip)   // skip previous items 
      .limit(limitNumber) 
      .populate("userId", "email role")
      .lean();


    // Total count for pagination
      const total = await Employee.countDocuments(query)


    // Format Data
    const result = employees.map((emp) => ({
      ...emp,
      id: emp._id.toString(),
      user: emp.userId
        ? {
            email: emp.userId.email,
            role: emp.userId.role,
          }
        : null,
    }));

      
    // Send response
      return res.json({
          data: result,
          total,
          page: pageNumber,
          totalPages: Math.ceil(total/ limitNumber), 
      });
      
  } catch (error) {
    console.error("GET EMPLOYEE ERROR:", error);
    return res.status(500).json({
      error: "Failed to fetch employees",
    });
  }
};






// Create employee
// POST /api/employees

export const createEmployee = async (req, res) => {

    try {
        const { firstName, lastName, email, phone, position, department, basicSalary, allowances, deductions, joinDate, password, role, bio } = req.body
        
        if (!email || !password || !firstName || !lastName) {
            return res.status(400).json({
                error: "Missing required fields"
            })
        }

        const hashed = await bcrypt.hash(password, 10)

        const user = await User.create({
            email,
            password: hashed,
            role: role || "EMPLOYEE"
        })


        const employee = await Employee.create({
            userId: user._id,
            firstName,
            lastName,
            email,
            phone,
            position,
            department: department || "Engineering",
            basicSalary: Number(basicSalary) || 0,
            allowances: Number(allowances) || 0,
            deductions: Number(deductions) || 0,
            joinDate: new Date(joinDate),
            bio: bio || "",
        })

        return res.status(201).json({
            success: true,
            employee
        })

    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                error: "Email already exists"
            });
        }
        console.error("Create employee error:", error)
        return res.status(500).json({
            error: "Failed to create employee"
        })
        
    }
};





// Update employee
// PUT /api/employees/:id

export const updateEmployee = async (req, res) => {

    try {
        const { id } = req.params
        const { firstName, lastName, email, phone, position, department, basicSalary, allowances, deductions, password, role, bio, employmentStatus } = req.body
        
        const employee = await Employee.findById(id);
        if (!employee) {
            return res.status(404).json({
                    error: "Employee not found"
                })
            
        }

        // Update employee record
        await Employee.findByIdAndUpdate(id, {
          firstName,
          lastName,
          email,
          phone,
          position,
          department: department || "Engineering",
          basicSalary: Number(basicSalary) || 0,
          allowances: Number(allowances) || 0,
          deductions: Number(deductions) || 0,
          employmentStatus: employmentStatus || "ACTIVE",
          bio: bio || ""
        })


        // Update user record
        const userUpdate = { email }

        if (role) userUpdate.role = role

        if (password) userUpdate.password = await bcrypt.hash(password, 10)

        await User.findByIdAndUpdate(employee.userId, userUpdate)


        return res.json({
            success: true
        })

    } catch (error) {

        if (error.code === 11000) {
          return res.status(400).json({
            error: "Email already exists",
          })
        }
            return res.status(500).json({
                error: "Failed to update employee"
            })
    }
};





// Delete employees
// DELETE /api/employees/:id

    export const deleteEmployee = async (req, res) => {
    
    try {
        const { id } = req.params;

        const employee = await Employee.findById(id)

        if (!employee) {
            return res.status(404).json({
                    error: "Employee not found"
                })
        }

        employee.isDeleted = true;
        employee.employmentStatus = "INACTIVE"
        await employee.save()
        return res.json({
            success: true
        });
            

    } catch (error) {
        return res.status(500).json({
                error : "Failed to delete employee"
            }) 
    }
};
